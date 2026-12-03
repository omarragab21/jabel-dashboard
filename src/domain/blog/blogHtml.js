// Cleans the HTML of a blog post. Used by the dashboard editor (on paste, when leaving the HTML view and before saving)
// and, with the same rules, by the website before it renders a post (website/src/domain/blog/blogHtml.js).
// The backend must clean it with an allowlist of its own too: anything can be sent to the API directly.
//
// Kept: paragraphs, line breaks, h2-h4, bold / italic / underline / strike, lists, quotes, horizontal rules, links
// (http(s), mailto, tel, site paths) and images (http(s) or site paths) with an optional caption (<figure>).
// Dropped: scripts, styles, iframes, forms, event handlers, inline style / class, data: and javascript: URLs.
import DOMPurify from 'dompurify';

export const BLOG_ALLOWED_TAGS = [
  'p', 'br', 'h2', 'h3', 'h4', 'strong', 'b', 'em', 'i', 'u', 's', 'ul', 'ol', 'li', 'blockquote', 'hr',
  'a', 'img', 'figure', 'figcaption',
];
export const BLOG_ALLOWED_ATTR = ['href', 'title', 'src', 'alt', 'width', 'height', 'dir'];

const SAFE_LINK = /^(?:https?:\/\/|mailto:|tel:|\/(?![/\\])|#)/i;
const SAFE_IMAGE = /^(?:https?:\/\/|\/(?![/\\]))/i;

// A DOMPurify instance of its own, so these hooks never touch the app's other sanitizer (utils/sanitize.js).
let purifier = null;
const getPurifier = () => {
  if (purifier) return purifier;
  purifier = DOMPurify(window);
  purifier.addHook('uponSanitizeAttribute', (node, data) => {
    if (data.attrName === 'src' && !(node.nodeName === 'IMG' && SAFE_IMAGE.test(data.attrValue.trim()))) data.keepAttr = false;
    if (data.attrName === 'href' && !SAFE_LINK.test(data.attrValue.trim())) data.keepAttr = false;
    if ((data.attrName === 'width' || data.attrName === 'height') && !/^\d{1,4}$/.test(data.attrValue)) data.keepAttr = false;
    if (data.attrName === 'dir' && !['rtl', 'ltr', 'auto'].includes(data.attrValue)) data.keepAttr = false;
  });
  purifier.addHook('afterSanitizeAttributes', (node) => {
    if (node.nodeName === 'A') {
      // Other sites open in a new tab, without access to this page.
      if (/^https?:\/\//i.test(node.getAttribute('href') || '')) {
        node.setAttribute('target', '_blank');
        node.setAttribute('rel', 'noopener noreferrer nofollow');
      }
    }
    if (node.nodeName === 'IMG') {
      if (!node.getAttribute('src')) node.remove();
      else {
        node.setAttribute('loading', 'lazy');
        if (!node.hasAttribute('alt')) node.setAttribute('alt', '');
      }
    }
  });
  return purifier;
};

// Text and inline tags straight at the top (the first line typed in an empty editor, text pasted from Word) go into
// a <p>, so every line of the post is a block the website can space.
const BLOCKS = new Set(['P', 'H2', 'H3', 'H4', 'UL', 'OL', 'BLOCKQUOTE', 'HR', 'FIGURE']);
const wrapLooseText = (root) => {
  let paragraph = null;
  [...root.childNodes].forEach((node) => {
    if (node.nodeType === 1 && BLOCKS.has(node.nodeName)) { paragraph = null; return; }
    if (node.nodeType === 3 && !node.textContent.trim() && !paragraph) { node.remove(); return; }
    if (!paragraph) {
      paragraph = root.ownerDocument.createElement('p');
      root.insertBefore(paragraph, node);
    }
    paragraph.appendChild(node);
  });
};

/** The cleaned HTML ('' for anything that is not text). Needs a browser (DOMPurify). */
export function cleanBlogHtml(html) {
  if (typeof html !== 'string' || !html.trim()) return '';
  // The page title is the only <h1>: pasted h1 headings become h2, h5 / h6 become h4; a <div> line (Word, Chrome)
  // becomes a paragraph so two lines never run into one.
  const input = html.replace(/<(\/?)h1\b/gi, '<$1h2').replace(/<(\/?)h[56]\b/gi, '<$1h4').replace(/<(\/?)div\b/gi, '<$1p');
  const body = getPurifier().sanitize(input, {
    ALLOWED_TAGS: BLOG_ALLOWED_TAGS,
    ALLOWED_ATTR: [...BLOG_ALLOWED_ATTR, 'target', 'rel', 'loading'],
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
    KEEP_CONTENT: true, // text inside a dropped <span> / <div> / <font> stays
    FORBID_TAGS: ['script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'textarea', 'select', 'svg', 'math', 'link', 'meta', 'base'],
    RETURN_DOM: true,
  });
  wrapLooseText(body);
  return body.innerHTML
    // Paragraphs with nothing in them (left when the browser closes a <p> around a list) are dropped, and an empty
    // line left by the editor ("<p><br></p>") at the very start / end is noise.
    .replace(/<p>\s*<\/p>/g, '')
    .replace(/^(\s*<p>(?:\s|<br>|&nbsp;)*<\/p>)+|(<p>(?:\s|<br>|&nbsp;)*<\/p>\s*)+$/g, '')
    .trim();
}
