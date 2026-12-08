import React, { useEffect, useState } from "react";

interface SafeImageProps {
  src?: string;
  alt: string;
  fallbackEmoji?: string;
  className?: string;
  fallbackClassName?: string;
}

export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  alt,
  fallbackEmoji = "🛍️",
  className = "",
  fallbackClassName = "",
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`bg-peach text-on-peach flex items-center justify-center select-none ${fallbackClassName || className}`}
      >
        <span className="text-3xl leading-none" aria-hidden="true">
          {fallbackEmoji}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
