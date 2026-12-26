import React from 'react';
import { Helmet } from 'react-helmet-async';
import { DEFAULT_SITE_ORIGIN, buildCanonicalUrl } from '../features/sms/utils/blogSeoHelpers';

export interface SeoHeadProps {
  title: string;
  description: string;
  canonicalPath?: string;
  ogType?: 'website' | 'article';
  ogImage?: string;
  noIndex?: boolean;
  publishedTime?: string;
  tags?: string[];
  structuredData?: Record<string, unknown>;
}

export const SeoHead: React.FC<SeoHeadProps> = ({
  title,
  description,
  canonicalPath = '/',
  ogType = 'website',
  ogImage,
  noIndex = false,
  publishedTime,
  tags,
  structuredData,
}) => {
  const origin =
    typeof window !== 'undefined' && window.location?.origin
      ? window.location.origin
      : DEFAULT_SITE_ORIGIN;
  const canonicalUrl = buildCanonicalUrl(canonicalPath, DEFAULT_SITE_ORIGIN);
  const fullTitle = title.includes('PakEdu') ? title : `${title} | PakEdu Portal`;
  const cleanDescription = (description || '').trim().slice(0, 300);

  // Prevent navigation loops in Electron (file:) environment
  const isElectronFileProtocol = typeof window !== 'undefined' && window.location.protocol === 'file:';

  return (
    <Helmet prioritizeSeoTags>
      <title>{fullTitle}</title>
      <meta name="description" content={cleanDescription} />
      <link rel="canonical" href={canonicalUrl} />
      {noIndex && <meta name="robots" content="noindex, nofollow" />}

      {/* Open Graph */}
      <meta property="og:site_name" content="PakEdu Portal" />
      <meta property="og:type" content={ogType} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={cleanDescription} />
      <meta property="og:url" content={canonicalUrl} />
      {ogImage && <meta property="og:image" content={ogImage} />}
      {publishedTime && <meta property="article:published_time" content={publishedTime} />}
      {tags?.map((tag) => (
        <meta key={tag} property="article:tag" content={tag} />
      ))}

      {/* Twitter Card */}
      <meta name="twitter:card" content={ogImage ? 'summary_large_image' : 'summary'} />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={cleanDescription} />
      {ogImage && <meta name="twitter:image" content={ogImage} />}
      <meta name="twitter:url" content={isElectronFileProtocol ? origin : `${origin}${canonicalPath}`} />

      {structuredData && (
        <script type="application/ld+json">{JSON.stringify(structuredData)}</script>
      )}
    </Helmet>
  );
};