import type { N8nAgentConfig, ProductItem, ShopProfile } from "../types";

/**
 * Generates an importable n8n Workflow JSON connecting a Schedule Trigger / MarketMate Webhook
 * -> Gemini AI message generator -> WhatsApp Business Cloud sender.
 */
export function buildN8nWorkflowJson(opts: {
  agent: N8nAgentConfig;
  shop: ShopProfile;
  products: ProductItem[];
  language: string;
}): string {
  const { agent, shop, products, language } = opts;
  const catalogSummary = products
    .slice(0, 6)
    .map((p) => `${p.name} (₹${p.price})`)
    .join(", ");

  const [hourStr = "11", minStr = "00"] = agent.scheduleTime.split(":");
  const hour = Math.max(0, Math.min(23, Number(hourStr) || 11));
  const minute = Math.max(0, Math.min(59, Number(minStr) || 0));

  const workflow = {
    name: `MarketMate AI — ${agent.name} (${shop.shopName})`,
    nodes: [
      {
        parameters: {
          rule: {
            interval: [
              {
                field: "cronExpression",
                expression: `${minute} ${hour} * * ${
                  agent.cadence === "Weekdays"
                    ? "1-5"
                    : agent.cadence === "Weekends"
                      ? "0,6"
                      : agent.cadence === "Mon-Wed-Fri"
                        ? "1,3,5"
                        : "*"
                }`,
              },
            ],
          },
        },
        id: "schedule-trigger",
        name: "Scheduled Trigger",
        type: "n8n-nodes-base.scheduleTrigger",
        typeVersion: 1.2,
        position: [220, 240],
      },
      {
        parameters: {
          httpMethod: "POST",
          path: `marketmate-${shop.slug}`,
          responseMode: "onReceived",
        },
        id: "marketmate-webhook",
        name: "MarketMate Webhook Trigger",
        type: "n8n-nodes-base.webhook",
        typeVersion: 2,
        position: [220, 440],
      },
      {
        parameters: {
          method: "POST",
          url: "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
          authentication: "genericCredentialType",
          genericAuthType: "httpQueryAuth",
          sendBody: true,
          specifyBody: "json",
          jsonBody: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: `Write a fresh, warm 2-sentence WhatsApp message for "${shop.shopName}" (${shop.businessType}) targeting ${agent.audience} in ${language}. Goal: ${agent.goal}. Products: ${catalogSummary || shop.whatYouSell}. Keep currency in ₹.`,
                  },
                ],
              },
            ],
          }),
        },
        id: "gemini-writer",
        name: "Gemini AI WhatsApp Copywriter",
        type: "n8n-nodes-base.httpRequest",
        typeVersion: 4.2,
        position: [520, 320],
      },
      {
        parameters: {
          operation: "send",
          recipientPhoneNumber: "={{ $json.recipientPhone || '" + (shop.phone || "+919876543210") + "' }}",
          textBody:
            "={{ $json.generatedMessage || $json.candidates?.[0]?.content?.parts?.[0]?.text || 'Fresh specials ready today!' }}",
        },
        id: "whatsapp-sender",
        name: "WhatsApp Business Cloud",
        type: "n8n-nodes-base.whatsApp",
        typeVersion: 1,
        position: [820, 320],
      },
    ],
    connections: {
      "Scheduled Trigger": {
        main: [[{ node: "Gemini AI WhatsApp Copywriter", type: "main", index: 0 }]],
      },
      "MarketMate Webhook Trigger": {
        main: [[{ node: "WhatsApp Business Cloud", type: "main", index: 0 }]],
      },
      "Gemini AI WhatsApp Copywriter": {
        main: [[{ node: "WhatsApp Business Cloud", type: "main", index: 0 }]],
      },
    },
    active: agent.active,
    settings: {
      executionOrder: "v1",
    },
    meta: {
      generatedBy: "MarketMate AI n8n Plugin",
      shopHandle: `@${shop.slug}`,
    },
  };

  return JSON.stringify(workflow, null, 2);
}
