import React, { useState } from 'react';
import {
  getExternalImageCrossOrigin,
  getResponsiveImageSources,
  resolveCloudinaryLocalFallback,
} from '../utils/responsiveImage';

export interface ResponsivePictureProps
  extends React.ComponentPropsWithRef<'img'> {
  src: string;
  alt: string;
  sizes?: string;
  pictureClassName?: string;
  cloudinaryWidths?: readonly number[];
  fallbackSrc?: string;
  defaultWidth?: number;
  defaultHeight?: number;
}

const FAILED_REMOTE_SRCS = new Set<string>();

export function ResponsivePicture({
  src,
  alt,
  sizes,
  pictureClassName = 'contents',
  cloudinaryWidths,
  fallbackSrc: explicitFallbackSrc,
  defaultWidth,
  defaultHeight,
  width,
  height,
  crossOrigin,
  decoding = 'async',
  onError,
  ...imgProps
}: ResponsivePictureProps) {
  const [failedRemoteSrc, setFailedRemoteSrc] = useState<string | null>(null);
  const resolvedFallback =
    explicitFallbackSrc || resolveCloudinaryLocalFallback(src);
  const isFallbackActive =
    Boolean(resolvedFallback) &&
    (failedRemoteSrc === src || FAILED_REMOTE_SRCS.has(src));
  const activeSrc =
    isFallbackActive && resolvedFallback ? resolvedFallback : src;

  const sources = getResponsiveImageSources(activeSrc, cloudinaryWidths);
  const resolvedWidth = width ?? sources.width ?? defaultWidth;
  const resolvedHeight = height ?? sources.height ?? defaultHeight;
  const resolvedCrossOrigin = crossOrigin ?? getExternalImageCrossOrigin(activeSrc);
  const effectiveSizes = sizes ?? '100vw';

  const handleImgError: React.ReactEventHandler<HTMLImageElement> = (e) => {
    if (resolvedFallback && (!FAILED_REMOTE_SRCS.has(src) || failedRemoteSrc !== src)) {
      FAILED_REMOTE_SRCS.add(src);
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
        crossOrigin={resolvedCrossOrigin}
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
        crossOrigin={resolvedCrossOrigin}
        decoding={decoding}
        onError={handleImgError}
        {...imgProps}
      />
    </picture>
  );
}
