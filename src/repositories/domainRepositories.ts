import type { Firestore } from "firebase-admin/firestore";
import type {
  AgentRunDoc,
  CampaignDoc,
  CampaignResultDoc,
  ContentItemDoc,
  CustomerDoc,
  InsightDoc,
  LocalEventDoc,
  LoyaltyDoc,
  OfferDoc,
  OrderDoc,
  ProductDoc,
  SaleDoc,
  SegmentDoc,
  SubscriptionDoc,
} from "../types/domain";
import {
  FirestoreBusinessRepository,
  InMemoryBusinessRepository,
  type BusinessRepository,
} from "./businessRepository";
import {
  FirestorePublicShopRepository,
  InMemoryPublicShopRepository,
  type PublicShopRepository,
} from "./publicShopRepository";
import {
  FirestoreBusinessSubcollectionRepository,
  InMemoryBusinessSubcollectionRepository,
  type BusinessSubcollectionRepository,
} from "./subcollectionRepository";
import {
  FirestoreUsageRepository,
  InMemoryUsageRepository,
  type UsageRepository,
} from "./usageRepository";
import {
  FirestoreUserRepository,
  InMemoryUserRepository,
  type UserRepository,
} from "./userRepository";

/**
 * Unified container holding typed repositories for every MarketMate AI Firestore collection.
 */
export interface DomainRepositories {
  users: UserRepository;
  businesses: BusinessRepository;
  publicShops: PublicShopRepository;
  usage: UsageRepository;

  // Subcollections under businesses/{bid}/*
  products: BusinessSubcollectionRepository<ProductDoc>;
  contentItems: BusinessSubcollectionRepository<ContentItemDoc>;
  campaigns: BusinessSubcollectionRepository<CampaignDoc>;
  segments: BusinessSubcollectionRepository<SegmentDoc>;
  offers: BusinessSubcollectionRepository<OfferDoc>;
  customers: BusinessSubcollectionRepository<CustomerDoc>;
  orders: BusinessSubcollectionRepository<OrderDoc>;
  loyalty: BusinessSubcollectionRepository<LoyaltyDoc>;
  subscriptions: BusinessSubcollectionRepository<SubscriptionDoc>;
  sales: BusinessSubcollectionRepository<SaleDoc>;
  campaignResults: BusinessSubcollectionRepository<CampaignResultDoc>;
  insights: BusinessSubcollectionRepository<InsightDoc>;
  events: BusinessSubcollectionRepository<LocalEventDoc>;
  agentRuns: BusinessSubcollectionRepository<AgentRunDoc>;
}

export function createFirestoreDomainRepositories(db: Firestore): DomainRepositories {
  const businesses = new FirestoreBusinessRepository(db);
  return {
    users: new FirestoreUserRepository(db),
    businesses,
    publicShops: new FirestorePublicShopRepository(db),
    usage: new FirestoreUsageRepository(db),

    products: new FirestoreBusinessSubcollectionRepository<ProductDoc>(db, businesses, "products"),
    contentItems: new FirestoreBusinessSubcollectionRepository<ContentItemDoc>(db, businesses, "contentItems"),
    campaigns: new FirestoreBusinessSubcollectionRepository<CampaignDoc>(db, businesses, "campaigns"),
    segments: new FirestoreBusinessSubcollectionRepository<SegmentDoc>(db, businesses, "segments"),
    offers: new FirestoreBusinessSubcollectionRepository<OfferDoc>(db, businesses, "offers"),
    customers: new FirestoreBusinessSubcollectionRepository<CustomerDoc>(db, businesses, "customers"),
    orders: new FirestoreBusinessSubcollectionRepository<OrderDoc>(db, businesses, "orders"),
    loyalty: new FirestoreBusinessSubcollectionRepository<LoyaltyDoc>(db, businesses, "loyalty"),
    subscriptions: new FirestoreBusinessSubcollectionRepository<SubscriptionDoc>(db, businesses, "subscriptions"),
    sales: new FirestoreBusinessSubcollectionRepository<SaleDoc>(db, businesses, "sales"),
    campaignResults: new FirestoreBusinessSubcollectionRepository<CampaignResultDoc>(db, businesses, "campaignResults"),
    insights: new FirestoreBusinessSubcollectionRepository<InsightDoc>(db, businesses, "insights"),
    events: new FirestoreBusinessSubcollectionRepository<LocalEventDoc>(db, businesses, "events"),
    agentRuns: new FirestoreBusinessSubcollectionRepository<AgentRunDoc>(db, businesses, "agentRuns"),
  };
}

export function createInMemoryDomainRepositories(): DomainRepositories {
  const businesses = new InMemoryBusinessRepository();
  return {
    users: new InMemoryUserRepository(),
    businesses,
    publicShops: new InMemoryPublicShopRepository(),
    usage: new InMemoryUsageRepository(),

    products: new InMemoryBusinessSubcollectionRepository<ProductDoc>(businesses),
    contentItems: new InMemoryBusinessSubcollectionRepository<ContentItemDoc>(businesses),
    campaigns: new InMemoryBusinessSubcollectionRepository<CampaignDoc>(businesses),
    segments: new InMemoryBusinessSubcollectionRepository<SegmentDoc>(businesses),
    offers: new InMemoryBusinessSubcollectionRepository<OfferDoc>(businesses),
    customers: new InMemoryBusinessSubcollectionRepository<CustomerDoc>(businesses),
    orders: new InMemoryBusinessSubcollectionRepository<OrderDoc>(businesses),
    loyalty: new InMemoryBusinessSubcollectionRepository<LoyaltyDoc>(businesses),
    subscriptions: new InMemoryBusinessSubcollectionRepository<SubscriptionDoc>(businesses),
    sales: new InMemoryBusinessSubcollectionRepository<SaleDoc>(businesses),
    campaignResults: new InMemoryBusinessSubcollectionRepository<CampaignResultDoc>(businesses),
    insights: new InMemoryBusinessSubcollectionRepository<InsightDoc>(businesses),
    events: new InMemoryBusinessSubcollectionRepository<LocalEventDoc>(businesses),
    agentRuns: new InMemoryBusinessSubcollectionRepository<AgentRunDoc>(businesses),
  };
}
