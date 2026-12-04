import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Calendar, Search, Tag, User } from 'lucide-react';
import { SeoHead } from './SeoHead';
import { MarketingFooter, MarketingHeader } from './MarketingChrome';
import { useSms } from '../features/sms/context/SmsContext';

interface BlogListPageProps {
  isAuthenticated?: boolean;
  defaultPortalPath?: string;
  onGetStarted: () => void;
  onSignIn: () => void;
  onTryDemo: () => void;
}

export const BlogListPage: React.FC<BlogListPageProps> = ({
  isAuthenticated = false,
  defaultPortalPath = '/dashboard',
  onGetStarted,
  onSignIn,
  onTryDemo,
}) => {
  const { publishedBlogPosts, loadingBlogPosts } = useSms();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string>('ALL');

  const allTags = useMemo(() => {
    const tagSet = new Set<string>();
    publishedBlogPosts.forEach((p) => {
      (p.tags || []).forEach((t) => tagSet.add(t));
    });
    return ['ALL', ...Array.from(tagSet)];
  }, [publishedBlogPosts]);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return publishedBlogPosts.filter((post) => {
      const matchesTag =
        selectedTag === 'ALL' || (post.tags || []).includes(selectedTag);
      const matchesQuery =
        !q ||
        post.title.toLowerCase().includes(q) ||
        post.excerpt.toLowerCase().includes(q) ||
        post.author.toLowerCase().includes(q) ||
        (post.tags || []).some((t) => t.toLowerCase().includes(q));
      return matchesTag && matchesQuery;
    });
  }, [publishedBlogPosts, selectedTag, searchQuery]);

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#FAF8F5] text-[#1C1917]">
      <SeoHead
        title="PakEdu Blog & Guides — School Management & AI Education in Pakistan"
        description="Guides on managing school fees digitally, Sindh STBB & Punjab PTB AI lesson planning, BPS salary & pension rules, and parent-student portals."
        canonicalPath="/blog"
      />

      <MarketingHeader
        isAuthenticated={isAuthenticated}
        defaultPortalPath={defaultPortalPath}
        onGetStarted={onGetStarted}
        onSignIn={onSignIn}
        onTryDemo={onTryDemo}
      />

      <main className="flex-1">
        {/* Hero */}
        <section
          className="py-12 sm:py-16 text-white"
          style={{
            background: 'linear-gradient(135deg, #0F172A 0%, #58181D 100%)',
          }}
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 text-[#FED7AA] text-xs font-bold uppercase tracking-wider">
              <BookOpen className="w-3.5 h-3.5" />
              <span>PakEdu Knowledge &amp; Guides</span>
            </span>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight">
              Educational Resources for Schools &amp; Teachers
            </h1>
            <p className="text-sm sm:text-base text-slate-200 max-w-2xl leading-relaxed">
              Practical playbooks on digital fee collection, Sindh &amp; Punjab AI teaching
              workflows, BPS-01 to BPS-22 payroll rules, and modern campus leadership.
            </p>
          </div>
        </section>

        {/* Search & Tag Filter */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
          <div className="bg-white border border-[#E7E0D4] rounded-2xl p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search articles by topic, board, or keyword..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#FAF8F5] border border-[#E7E0D4] text-sm focus:outline-none focus:ring-2 focus:ring-[#7F1D1D]/30"
              />
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {allTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setSelectedTag(tag)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                    selectedTag === tag
                      ? 'bg-[#7F1D1D] text-white'
                      : 'bg-[#FAF8F5] text-slate-700 border border-[#E7E0D4] hover:border-[#7F1D1D]/40'
                  }`}
                >
                  {tag === 'ALL' ? 'All Topics' : tag}
                </button>
              ))}
            </div>
          </div>

          {loadingBlogPosts && filteredPosts.length === 0 ? (
            <div className="text-center py-12 text-sm text-slate-500">
              Loading educational articles...
            </div>
          ) : filteredPosts.length === 0 ? (
            <div className="bg-white border border-[#E7E0D4] rounded-2xl p-10 text-center space-y-2">
              <p className="text-base font-bold text-[#0F172A]">No matching articles found</p>
              <p className="text-xs text-slate-500">
                Try clearing your filter or searching for fee management, STBB, or BPS salary.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredPosts.map((post) => (
                <article
                  key={post.id}
                  className="bg-white border border-[#E7E0D4] rounded-3xl overflow-hidden shadow-xs hover:shadow-md hover:border-[#C2410C]/50 transition flex flex-col justify-between"
                >
                  <div>
                    {post.featuredImage ? (
                      <img
                        src={post.featuredImage}
                        alt={post.title}
                        loading="lazy"
                        decoding="async"
                        className="w-full h-48 object-cover"
                      />
                    ) : (
                      <div
                        className="w-full h-36 px-5 py-4 flex items-end justify-between"
                        style={{
                          background:
                            'linear-gradient(135deg, #0F172A 0%, #58181D 100%)',
                        }}
                      >
                        <span className="px-2.5 py-1 rounded-lg bg-white/15 text-[#FED7AA] text-[10px] font-bold uppercase tracking-wider">
                          {post.tags[0] || 'PakEdu Article'}
                        </span>
                        <span className="text-[11px] font-mono text-slate-300">
                          {post.readTimeMinutes || 3} min read
                        </span>
                      </div>
                    )}

                    <div className="p-6 space-y-3">
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" />
                          {post.date}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <User className="w-3.5 h-3.5" />
                          {post.author}
                        </span>
                      </div>

                      <h2 className="text-lg font-extrabold text-[#0F172A] leading-snug">
                        <Link
                          to={`/blog/${post.slug}`}
                          className="hover:text-[#7F1D1D] transition"
                        >
                          {post.title}
                        </Link>
                      </h2>

                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed line-clamp-3">
                        {post.excerpt}
                      </p>

                      {post.tags && post.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {post.tags.slice(0, 3).map((tag) => (
                            <span
                              key={tag}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FAF8F5] border border-[#E7E0D4] text-[10px] font-semibold text-slate-600"
                            >
                              <Tag className="w-2.5 h-2.5" />
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="px-6 pb-6">
                    <Link
                      to={`/blog/${post.slug}`}
                      className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#7F1D1D] hover:text-[#C2410C] transition"
                    >
                      <span>Read Full Article</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>

      <MarketingFooter />
    </div>
  );
};

export default BlogListPage;
