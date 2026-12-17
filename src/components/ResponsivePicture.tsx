import React, { useState } from 'react';
import {
  getResponsiveImageSources,
  resolveCloudinaryLocalFallback,
} from '../utils/responsiveImage';

export interface ResponsivePictureProps
  extends React.ImgHTMLAttributes<HTMLImageElement> {
  src: string;
  alt: string;
  sizes?: string;
  pictureClassName?: string;
  cloudinaryWidths?: readonly number[];
  fallbackSrc?: string;
}

export function ResponsivePicture({
  src,
  alt,
  sizes,
  pictureClassName = 'contents',
  cloudinaryWidths,
  fallbackSrc: explicitFallbackSrc,
  width,
  height,
  decoding = 'async',
  onError,
  ...imgProps
}: ResponsivePictureProps) {
  const [failedRemoteSrc, setFailedRemoteSrc] = useState<string | null>(null);
  const resolvedFallback =
    explicitFallbackSrc || resolveCloudinaryLocalFallback(src);
  const isFallbackActive = failedRemoteSrc === src && Boolean(resolvedFallback);
  const activeSrc =
    isFallbackActive && resolvedFallback ? resolvedFallback : src;

  const sources = getResponsiveImageSources(activeSrc, cloudinaryWidths);
  const resolvedWidth = width ?? sources.width;
  const resolvedHeight = height ?? sources.height;
  const effectiveSizes = sizes ?? '100vw';

  const handleImgError: React.ReactEventHandler<HTMLImageElement> = (e) => {
    if (resolvedFallback && failedRemoteSrc !== src) {
      setFailedRemoteSrc(src);
    }
    onError?.(e);
  };

  if (!sources.avifSrcSet && !sources.webpSrcSet) {
    return (
      <img
        src={sources.fallbackSrc ?? activeSrc}
        alt={alt}
        width={resolvedWidth}
        height={resolvedHeight}
        decoding={decoding}
        onError={handleImgError}
        {...imgProps}
      />
    );
  }

  return (
    <picture className={pictureClassName}>
      {sources.avifSrcSet && (
        <source type="image/avif" srcSet={sources.avifSrcSet} sizes={effectiveSizes} />
      )}
      {sources.webpSrcSet && (
        <source type="image/webp" srcSet={sources.webpSrcSet} sizes={effectiveSizes} />
      )}
      <img
        src={sources.fallbackSrc ?? activeSrc}
        alt={alt}
        width={resolvedWidth}
        height={resolvedHeight}
        decoding={decoding}
        onError={handleImgError}
        {...imgProps}
      />
    </picture>
  );
}
