import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Eye,
  FilePlus2,
  Globe,
  RefreshCw,
  Save,
  Trash2,
} from 'lucide-react';
import { useSms } from '../context/SmsContext';
import { slugifyBlogTitle } from '../utils/blogSeoHelpers';
import type { BlogPost } from '../types';
import { AdminPasswordConfirmModal } from '../../../components/AdminPasswordConfirmModal';

export const SuperAdminBlogCmsPanel: React.FC = () => {
  const {
    blogPosts,
    loadingBlogPosts,
    refreshBlogPosts,
    saveBlogPost,
    deleteBlogPost,
  } = useSms();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [showEditor, setShowEditor] = useState(false);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [author, setAuthor] = useState('PakEdu Editorial Team');
  const [tagsText, setTagsText] = useState('Education, School Management');
  const [featuredImage, setFeaturedImage] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [content, setContent] = useState('');
  const [seoTitle, setSeoTitle] = useState('');
  const [seoDescription, setSeoDescription] = useState('');
  const [published, setPublished] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BlogPost | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setSlug('');
    setSlugManuallyEdited(false);
    setAuthor('PakEdu Editorial Team');
    setTagsText('Education, School Management');
    setFeaturedImage('');
    setExcerpt('');
    setContent('');
    setSeoTitle('');
    setSeoDescription('');
    setPublished(true);
  };

  const openNewArticle = () => {
    resetForm();
    setFeedback(null);
    setShowEditor(true);
  };

  const openEditArticle = (post: BlogPost) => {
    setEditingId(post.id);
    setTitle(post.title);
    setSlug(post.slug);
    setSlugManuallyEdited(true);
    setAuthor(post.author || 'PakEdu Editorial Team');
    setTagsText((post.tags || []).join(', '));
    setFeaturedImage(post.featuredImage || '');
    setExcerpt(post.excerpt || '');
    setContent(post.content || '');
    setSeoTitle(post.seoTitle || '');
    setSeoDescription(post.seoDescription || '');
    setPublished(Boolean(post.published));
    setFeedback(null);
    setShowEditor(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const saved = await saveBlogPost({
        id: editingId || undefined,
        title,
        slug: slug || slugifyBlogTitle(title),
        author,
        tags: tagsText,
        featuredImage,
        excerpt,
        content,
        seoTitle,
        seoDescription,
        published,
      });
      if (saved) {
        setFeedback({
          type: 'ok',
          text: `Saved "${saved.title}" (${saved.published ? 'Published Live' : 'Saved as Draft'}).`,
        });
        setShowEditor(false);
        resetForm();
      }
    } catch (err: any) {
      setFeedback({
        type: 'err',
        text: err?.message || 'Unable to save blog article.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublish = async (post: BlogPost) => {
    try {
      await saveBlogPost({
        ...post,
        published: !post.published,
      });
      setFeedback({
        type: 'ok',
        text: `"${post.title}" is now ${!post.published ? 'Published' : 'Unpublished (Draft)'}.`,
      });
    } catch (err: any) {
      setFeedback({ type: 'err', text: err?.message || 'Could not update status.' });
    }
  };

  const handleDelete = async (post: BlogPost) => {
    // Open the Super Admin password re-verification modal instead of deleting instantly.
    setDeleteTarget(post);
  };

  const stats = useMemo(() => {
    const pub = blogPosts.filter((p) => p.published).length;
    return {
      total: blogPosts.length,
      published: pub,
      drafts: blogPosts.length - pub,
    };
  }, [blogPosts]);

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-2xl p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#7F1D1D] dark:text-[#FED7AA]" />
            <h2 className="text-lg font-extrabold text-[#1C1917] dark:text-[#FAF8F5]">
              SEO &amp; Public Blog CMS (`/blog`)
            </h2>
          </div>
          <p className="text-xs text-[#57534E] dark:text-[#D6CCC2]">
            Create SEO-indexed articles in <code className="font-mono">blogPosts/</code>. Published
            posts automatically appear on the landing page, <code className="font-mono">/blog</code>, and{' '}
            <code className="font-mono">/sitemap.xml</code>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void refreshBlogPosts()}
            disabled={loadingBlogPosts}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5] hover:bg-[#F3EFEA] dark:hover:bg-[#3F1014] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingBlogPosts ? 'animate-spin' : ''}`} />
            <span>Sync</span>
          </button>

          <Link
            to="/blog"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] text-xs font-bold text-[#7F1D1D] dark:text-[#FED7AA] hover:bg-[#FEF2F2] dark:hover:bg-[#3F1014]"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>View Public /blog</span>
          </Link>

          <button
            type="button"
            onClick={openNewArticle}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#7F1D1D] hover:bg-[#651414] text-white text-xs font-bold shadow-xs cursor-pointer"
          >
            <FilePlus2 className="w-4 h-4" />
            <span>New Blog Post</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-3 gap-3">
        <div className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-xl p-3.5">
          <div className="text-[11px] font-semibold text-[#57534E] dark:text-[#D6CCC2]">
            Total Articles
          </div>
          <div className="text-xl font-extrabold font-mono text-[#1C1917] dark:text-[#FAF8F5]">
            {stats.total}
          </div>
        </div>
        <div className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-xl p-3.5">
          <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
            Published Live
          </div>
          <div className="text-xl font-extrabold font-mono text-emerald-700 dark:text-emerald-300">
            {stats.published}
          </div>
        </div>
        <div className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-xl p-3.5">
          <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">
            Drafts
          </div>
          <div className="text-xl font-extrabold font-mono text-amber-700 dark:text-amber-300">
            {stats.drafts}
          </div>
        </div>
      </div>

      {feedback && (
        <div
          className={`px-4 py-3 rounded-xl text-xs font-bold border ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Editor Modal/Form Card */}
      {showEditor && (
        <form
          onSubmit={handleSave}
          className="bg-[#FFFDF9] dark:bg-[#211415] border-2 border-[#7F1D1D]/40 rounded-2xl p-5 sm:p-6 shadow-md space-y-4"
        >
          <div className="flex items-center justify-between border-b border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] pb-3">
            <h3 className="text-base font-extrabold text-[#1C1917] dark:text-[#FAF8F5]">
              {editingId ? 'Edit Blog Article' : 'Compose New Blog Article'}
            </h3>
            <button
              type="button"
              onClick={() => setShowEditor(false)}
              className="text-xs font-bold text-[#57534E] hover:text-[#1C1917] dark:text-[#D6CCC2] cursor-pointer"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                Article Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => {
                  const next = e.target.value;
                  setTitle(next);
                  if (!slugManuallyEdited) {
                    setSlug(slugifyBlogTitle(next));
                  }
                }}
                placeholder="e.g. Digital Attendance & Fee Tracking Guide for Sindh Schools"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#170D0E] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.18)] text-xs sm:text-sm"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                URL Slug (/blog/...)
              </label>
              <input
                type="text"
                value={slug}
                onChange={(e) => {
                  setSlugManuallyEdited(true);
                  setSlug(e.target.value);
                }}
                placeholder="auto-generated-from-title"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#170D0E] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.18)] text-xs font-mono"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                Author Name
              </label>
              <input
                type="text"
                value={author}
                onChange={(e) => setAuthor(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#170D0E] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.18)] text-xs sm:text-sm"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                Tags (comma separated)
              </label>
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="Fee Management, Sindh STBB, AI Lesson Planner"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#170D0E] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.18)] text-xs sm:text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                Featured Image URL (HTTPS optional)
              </label>
              <input
                type="url"
                value={featuredImage}
                onChange={(e) => setFeaturedImage(e.target.value)}
                placeholder="https://..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#170D0E] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.18)] text-xs"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                Short Excerpt (auto-generated if blank)
              </label>
              <input
                type="text"
                value={excerpt}
                onChange={(e) => setExcerpt(e.target.value)}
                placeholder="One or two sentence article summary..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-[#170D0E] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.18)] text-xs"
              />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                Article Content * (Markdown: ## Heading, ### Subheading, - Bullet, **Bold**, &gt; Quote)
              </label>
            </div>
            <textarea
              required
              rows={10}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder={`## Section Title\n\nWrite clear, practical guidance for schools and teachers...\n\n- Key takeaway 1\n- Key takeaway 2`}
              className="w-full px-3.5 py-3 rounded-xl bg-white dark:bg-[#170D0E] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.18)] text-xs sm:text-sm font-mono leading-relaxed"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-[#FAF8F5] dark:bg-[#170D0E] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.12)] rounded-xl p-4">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-[#57534E] dark:text-[#D6CCC2]">
                SEO Meta Title Override
              </label>
              <input
                type="text"
                value={seoTitle}
                onChange={(e) => setSeoTitle(e.target.value)}
                placeholder="Optional custom <title>"
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#211415] border border-[#E7E0D4] text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-[#57534E] dark:text-[#D6CCC2]">
                SEO Meta Description
              </label>
              <input
                type="text"
                value={seoDescription}
                onChange={(e) => setSeoDescription(e.target.value)}
                placeholder="150-160 char description for search engines"
                className="w-full px-3 py-2 rounded-lg bg-white dark:bg-[#211415] border border-[#E7E0D4] text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <label className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer">
              <input
                type="checkbox"
                checked={published}
                onChange={(e) => setPublished(e.target.checked)}
                className="w-4 h-4 accent-[#7F1D1D]"
              />
              <span>Publish publicly on /blog and include in sitemap</span>
            </label>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#7F1D1D] hover:bg-[#651414] text-white text-xs font-extrabold shadow-xs cursor-pointer disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Saving...' : editingId ? 'Update Article' : 'Publish Article'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Articles List */}
      <div className="bg-[#FFFDF9] dark:bg-[#211415] border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.14)] rounded-2xl overflow-hidden shadow-xs">
        <div className="divide-y divide-[#E7E0D4] dark:divide-[rgba(255,253,249,0.12)]">
          {blogPosts.map((post) => (
            <div
              key={post.id}
              className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[#FAF8F5] dark:hover:bg-[#2C1215]/40 transition"
            >
              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      post.published
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {post.published ? (
                      <>
                        <Globe className="w-3 h-3" /> Published
                      </>
                    ) : (
                      'Draft'
                    )}
                  </span>
                  {post.id.startsWith('seed_') && (
                    <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-semibold">
                      Starter Guide
                    </span>
                  )}
                  <span className="text-[11px] font-mono text-[#57534E] dark:text-[#D6CCC2]">
                    /blog/{post.slug}
                  </span>
                </div>

                <h3 className="text-sm sm:text-base font-extrabold text-[#1C1917] dark:text-[#FAF8F5] truncate">
                  {post.title}
                </h3>
                <p className="text-xs text-[#57534E] dark:text-[#D6CCC2] line-clamp-2">
                  {post.excerpt}
                </p>
                <div className="text-[11px] text-slate-500">
                  By {post.author} · {post.date} · {(post.tags || []).join(', ')}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {post.published && (
                  <Link
                    to={`/blog/${post.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.16)] text-xs font-bold hover:bg-white dark:hover:bg-[#3F1014]"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Preview</span>
                  </Link>
                )}

                <button
                  type="button"
                  onClick={() => openEditArticle(post)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#F3EFEA] dark:bg-[#3F1014] text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5] hover:bg-[#E7E0D4] cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleTogglePublish(post)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E7E0D4] dark:border-[rgba(255,253,249,0.16)] text-xs font-bold hover:bg-white dark:hover:bg-[#3F1014] cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{post.published ? 'Unpublish' : 'Publish'}</span>
                </button>

                {!post.id.startsWith('seed_') && (
                  <button
                    type="button"
                    onClick={() => void handleDelete(post)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold text-red-700 hover:bg-red-50 cursor-pointer"
                    title="Delete Article"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {deleteTarget && (
        <AdminPasswordConfirmModal
          isOpen={true}
          title="Delete Blog Article"
          description="This action cannot be undone. The blog article will be permanently removed from Firestore and the public /blog pages."
          itemSummary={`Title: "${deleteTarget.title}" | Slug: ${deleteTarget.slug}`}
          confirmLabel="Verify & Delete"
          onConfirm={async () => {
            const target = deleteTarget;
            if (!target) return;
            try {
              const ok = await deleteBlogPost(target.id);
              if (ok) {
                setFeedback({ type: 'ok', text: `Deleted article "${target.title}".` });
                if (editingId === target.id) {
                  setShowEditor(false);
                  resetForm();
                }
              }
            } catch (err) {
              setFeedback({ type: 'err', text: 'Failed to delete the blog article. Please try again.' });
            }
          }}
          onClose={() => setDeleteTarget(null)}
        />
      )}
    </div>
  );
};
