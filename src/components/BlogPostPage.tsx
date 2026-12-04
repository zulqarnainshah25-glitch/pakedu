import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Calendar, Clock, Tag, User } from 'lucide-react';
import { SeoHead } from './SeoHead';
import { MarketingFooter, MarketingHeader } from './MarketingChrome';
import { useSms } from '../features/sms/context/SmsContext';
import { fetchBlogPostBySlugFromFirestore } from '../features/sms/services/smsFirestoreService';
import {
  parseBlogContentBlocks,
  type BlogInlineSpan,
} from '../features/sms/utils/blogSeoHelpers';
import type { BlogPost } from '../features/sms/types';

interface BlogPostPageProps {
  isAuthenticated?: boolean;
  defaultPortalPath?: string;
  onGetStarted: () => void;
  onSignIn: () => void;
  onTryDemo: () => void;
}

function renderSpans(spans: BlogInlineSpan[], keyPrefix: string) {
  return spans.map((span, idx) => {
    const k = `${keyPrefix}_${idx}`;
    if (span.type === 'strong') {
      return (
        <strong key={k} className="font-bold text-[#0F172A]">
          {span.text}
        </strong>
      );
    }
    if (span.type === 'em') {
      return <em key={k}>{span.text}</em>;
    }
    if (span.type === 'code') {
      return (
        <code
          key={k}
          className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 font-mono text-[0.85em] text-[#7F1D1D]"
        >
          {span.text}
        </code>
      );
    }
    if (span.type === 'link' && span.href) {
      const isExternal = span.href.startsWith('https://') || span.href.startsWith('mailto:');
      return isExternal ? (
        <a
          key={k}
          href={span.href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#7F1D1D] underline font-semibold hover:text-[#C2410C]"
        >
          {span.text}
        </a>
      ) : (
        <Link
          key={k}
          to={span.href}
          className="text-[#7F1D1D] underline font-semibold hover:text-[#C2410C]"
        >
          {span.text}
        </Link>
      );
    }
    return <React.Fragment key={k}>{span.text}</React.Fragment>;
  });
}

export const BlogPostPage: React.FC<BlogPostPageProps> = ({
  isAuthenticated = false,
  defaultPortalPath = '/dashboard',
  onGetStarted,
  onSignIn,
  onTryDemo,
}) => {
  const { slug = '' } = useParams<{ slug: string }>();
  const { publishedBlogPosts } = useSms();
  const [remotePost, setRemotePost] = useState<BlogPost | null>(null);
  const [loadingRemote, setLoadingRemote] = useState<boolean>(false);

  const localMatch = useMemo(
    () => publishedBlogPosts.find((p) => p.slug === slug) || null,
    [publishedBlogPosts, slug]
  );

  useEffect(() => {
    let cancelled = false;
    if (!slug || localMatch) {
      setRemotePost(null);
      return;
    }
    setLoadingRemote(true);
    fetchBlogPostBySlugFromFirestore(slug)
      .then((found) => {
        if (!cancelled) setRemotePost(found);
      })
      .finally(() => {
        if (!cancelled) setLoadingRemote(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug, localMatch]);

  const post = localMatch || remotePost;

  const contentBlocks = useMemo(
    () => (post ? parseBlogContentBlocks(post.content) : []),
    [post]
  );

  const relatedPosts = useMemo(
    () => publishedBlogPosts.filter((p) => p.slug !== slug).slice(0, 3),
    [publishedBlogPosts, slug]
  );

  const articleStructuredData = useMemo(() => {
    if (!post) return undefined;
    return {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: post.seoTitle || post.title,
      description: post.seoDescription || post.excerpt,
      datePublished: post.publishedAt || post.date,
      dateModified: post.updatedAt || post.publishedAt || post.date,
      author: {
        '@type': 'Person',
        name: post.author,
      },
      publisher: {
        '@type': 'Organization',
        name: 'PakEdu Portal',
      },
    };
  }, [post]);

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#FAF8F5] text-[#1C1917]">
      {post ? (
        <SeoHead
          title={post.seoTitle || post.title}
          description={post.seoDescription || post.excerpt}
          canonicalPath={`/blog/${post.slug}`}
          ogType="article"
          ogImage={post.featuredImage || undefined}
          publishedTime={post.publishedAt || post.date}
          tags={post.tags}
          structuredData={articleStructuredData}
        />
      ) : (
        <SeoHead
          title="Article | PakEdu Blog"
          description="PakEdu Portal educational resources and guides."
          canonicalPath={`/blog/${slug}`}
        />
      )}

      <MarketingHeader
        isAuthenticated={isAuthenticated}
        defaultPortalPath={defaultPortalPath}
        onGetStarted={onGetStarted}
        onSignIn={onSignIn}
        onTryDemo={onTryDemo}
      />

      <main className="flex-1 py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto space-y-8">
          <Link
            to="/blog"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#7F1D1D] hover:text-[#C2410C] transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to All Articles</span>
          </Link>

          {loadingRemote && !post ? (
            <div className="bg-white border border-[#E7E0D4] rounded-3xl p-12 text-center text-sm text-slate-500">
              Loading article...
            </div>
          ) : !post ? (
            <div className="bg-white border border-[#E7E0D4] rounded-3xl p-12 text-center space-y-4">
              <h1 className="text-2xl font-extrabold text-[#0F172A]">Article Not Found</h1>
              <p className="text-sm text-slate-600">
                The requested article may have been moved or unpublished.
              </p>
              <Link
                to="/blog"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#7F1D1D] text-white text-xs font-bold"
              >
                <span>Browse All Guides</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          ) : (
            <article className="bg-white border border-[#E7E0D4] rounded-3xl overflow-hidden shadow-xs">
              {post.featuredImage && (
                <img
                  src={post.featuredImage}
                  alt={post.title}
                  loading="lazy"
                  decoding="async"
                  className="w-full max-h-96 object-cover border-b border-[#E7E0D4]"
                />
              )}

              <div className="p-6 sm:p-10 space-y-6">
                <header className="space-y-4 border-b border-[#E7E0D4] pb-6">
                  {post.tags && post.tags.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {post.tags.map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FEF2F2] border border-[#FECACA] text-[#7F1D1D] text-[11px] font-bold"
                        >
                          <Tag className="w-3 h-3" />
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}

                  <h1 className="text-2xl sm:text-4xl font-extrabold text-[#0F172A] leading-tight">
                    {post.title}
                  </h1>

                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                    {post.excerpt}
                  </p>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500 pt-1">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F172A]">
                      <User className="w-3.5 h-3.5 text-[#7F1D1D]" />
                      {post.author}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" />
                      {post.date}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5" />
                      {post.readTimeMinutes || 3} min read
                    </span>
                  </div>
                </header>

                {/* Safe Structured Article Renderer (Zero raw HTML script execution) */}
                <div className="space-y-4 text-sm sm:text-base text-slate-700 leading-relaxed">
                  {contentBlocks.map((block, index) => {
                    const key = `blk_${index}`;
                    if (block.type === 'h2') {
                      return (
                        <h2
                          key={key}
                          className="text-xl sm:text-2xl font-extrabold text-[#0F172A] pt-3"
                        >
                          {renderSpans(block.spans, key)}
                        </h2>
                      );
                    }
                    if (block.type === 'h3') {
                      return (
                        <h3
                          key={key}
                          className="text-lg font-bold text-[#7F1D1D] pt-2"
                        >
                          {renderSpans(block.spans, key)}
                        </h3>
                      );
                    }
                    if (block.type === 'blockquote') {
                      return (
                        <blockquote
                          key={key}
                          className="border-l-4 border-[#C2410C] bg-[#FAF8F5] px-4 py-3 rounded-r-xl italic text-[#0F172A] font-medium"
                        >
                          {renderSpans(block.spans, key)}
                        </blockquote>
                      );
                    }
                    if (block.type === 'ul') {
                      return (
                        <ul key={key} className="list-disc pl-6 space-y-2">
                          {block.items.map((itemSpans, liIdx) => (
                            <li key={`${key}_li_${liIdx}`}>
                              {renderSpans(itemSpans, `${key}_li_${liIdx}`)}
                            </li>
                          ))}
                        </ul>
                      );
                    }
                    if (block.type === 'ol') {
                      return (
                        <ol key={key} className="list-decimal pl-6 space-y-2">
                          {block.items.map((itemSpans, liIdx) => (
                            <li key={`${key}_li_${liIdx}`}>
                              {renderSpans(itemSpans, `${key}_li_${liIdx}`)}
                            </li>
                          ))}
                        </ol>
                      );
                    }
                    if (block.type === 'code') {
                      return (
                        <pre
                          key={key}
                          className="p-4 rounded-xl bg-[#0F172A] text-slate-100 text-xs font-mono overflow-x-auto"
                        >
                          <code>{block.code}</code>
                        </pre>
                      );
                    }
                    if (block.type === 'p') {
                      return <p key={key}>{renderSpans(block.spans, key)}</p>;
                    }
                    return null;
                  })}
                </div>

                {/* Inline Conversion CTA */}
                <div className="mt-8 p-6 rounded-2xl bg-[#0F172A] text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-sm font-extrabold">
                      Ready to try PakEdu Portal at your school?
                    </div>
                    <div className="text-xs text-slate-300">
                      Start with a 14-day free institutional trial including SMS, AI Tools &amp; Parent Portal.
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onGetStarted}
                    className="shrink-0 px-5 py-2.5 rounded-xl bg-[#C2410C] hover:bg-[#9A3412] text-white text-xs font-extrabold cursor-pointer"
                  >
                    Get Started Free →
                  </button>
                </div>
              </div>
            </article>
          )}

          {relatedPosts.length > 0 && (
            <section className="space-y-4 pt-4">
              <h2 className="text-lg font-extrabold text-[#0F172A]">More Guides &amp; Resources</h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {relatedPosts.map((rp) => (
                  <Link
                    key={rp.id}
                    to={`/blog/${rp.slug}`}
                    className="bg-white border border-[#E7E0D4] hover:border-[#7F1D1D]/40 rounded-2xl p-4 space-y-1.5 transition"
                  >
                    <div className="text-[11px] text-slate-500">{rp.date}</div>
                    <div className="text-sm font-extrabold text-[#0F172A] leading-snug">
                      {rp.title}
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>
      </main>

      <MarketingFooter />
    </div>
  );
};

export default BlogPostPage;
