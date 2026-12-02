import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/** Renders untrusted markdown safely: raw HTML is not rendered, unsafe URLs are stripped. */
export function Markdown({ children }: { children: string }) {
  return (
    <div className="prose-minutes">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children: c }) => (
            <a href={href} target="_blank" rel="noopener noreferrer">
              {c}
            </a>
          ),
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
