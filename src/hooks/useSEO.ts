/**
 * useSEO — Lightweight per-page SEO metadata manager.
 * Updates document title, meta description, canonical URL, OG tags, and Twitter tags.
 * Operates at document level — works with Vite's SPA routing without SSR.
 */

import { useEffect } from 'react';

interface SEOProps {
  title: string;
  description: string;
  canonical?: string;
  ogImage?: string;
  noIndex?: boolean;
}

const BASE_TITLE = 'Aveniq DataViz';
const BASE_URL = 'https://amz8z8u9.insforge.site';
const DEFAULT_OG_IMAGE = `${BASE_URL}/logo-128.png`;

function setMeta(selector: string, attribute: string, value: string) {
  let el = document.querySelector(selector) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    if (attribute === 'property') {
      el.setAttribute('property', selector.replace('[property="', '').replace('"]', ''));
    } else {
      el.setAttribute('name', selector.replace('[name="', '').replace('"]', ''));
    }
    document.head.appendChild(el);
  }
  el.setAttribute('content', value);
}

function setCanonical(href: string) {
  let el = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export function useSEO({ title, description, canonical, ogImage, noIndex = false }: SEOProps) {
  useEffect(() => {
    const fullTitle = `${title} | ${BASE_TITLE}`;
    const canonicalUrl = canonical ? `${BASE_URL}${canonical}` : undefined;
    const ogImg = ogImage || DEFAULT_OG_IMAGE;

    // Document title
    document.title = fullTitle;

    // Standard meta
    setMeta('[name="description"]', 'name', description);
    setMeta('[name="robots"]', 'name', noIndex ? 'noindex, nofollow' : 'index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1');

    // Canonical URL
    if (canonicalUrl) setCanonical(canonicalUrl);

    // Open Graph
    setMeta('[property="og:title"]', 'property', fullTitle);
    setMeta('[property="og:description"]', 'property', description);
    setMeta('[property="og:image"]', 'property', ogImg);
    if (canonicalUrl) setMeta('[property="og:url"]', 'property', canonicalUrl);

    // Twitter Card
    setMeta('[name="twitter:title"]', 'name', fullTitle);
    setMeta('[name="twitter:description"]', 'name', description);
    setMeta('[name="twitter:image"]', 'name', ogImg);
    if (canonicalUrl) setMeta('[name="twitter:url"]', 'name', canonicalUrl);
  }, [title, description, canonical, ogImage, noIndex]);
}
