'use client';

import { useEffect } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Link from '@tiptap/extension-link';
import { Bold, Heading2, Italic, Link2, List, ListOrdered, Underline as UnderlineIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Limited rich text for website copy: paragraphs, bold/italic/underline, links, lists, subheadings.
 * Output is HTML that the website sanitizes again at render time.
 */
export function RichTextInput({ value, onChange, id, minimal }: { value: string; onChange: (html: string) => void; id?: string; minimal?: boolean }) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3, 4] }, codeBlock: false, code: false, horizontalRule: false, link: false }),
      Link.configure({ openOnClick: false, autolink: true, protocols: ['tel', 'mailto'], HTMLAttributes: { rel: null, target: null } }),
    ],
    content: value,
    editorProps: { attributes: { id: id ?? '', class: 'prose-cms min-h-24 px-3 py-2 text-sm outline-none', 'aria-multiline': 'true', role: 'textbox' } },
    onUpdate: ({ editor: e }) => onChange(e.isEmpty ? '' : e.getHTML()),
  });
  // Keep in sync when the value changes from outside (e.g. reload after conflict).
  useEffect(() => {
    if (editor && !editor.isFocused && editor.getHTML() !== value) editor.commands.setContent(value || '', { emitUpdate: false });
  }, [value, editor]);
  if (!editor) return <div className="min-h-24 rounded-md border bg-slate-50" />;
  const btn = (active: boolean, label: string, onClick: () => void, Icon: React.ComponentType<{ className?: string }>) => (
    <button type="button" aria-label={label} title={label} aria-pressed={active} onMouseDown={(e) => e.preventDefault()} onClick={onClick}
      className={cn('rounded p-1.5 text-slate-600 hover:bg-slate-100', active && 'bg-slate-200 text-slate-900')}><Icon className="size-3.5" /></button>
  );
  return (
    <div className="rounded-md border border-input bg-white focus-within:ring-2 focus-within:ring-ring/50">
      <div className="flex flex-wrap gap-0.5 border-b px-1 py-1">
        {btn(editor.isActive('bold'), 'Bold', () => editor.chain().focus().toggleBold().run(), Bold)}
        {btn(editor.isActive('italic'), 'Italic', () => editor.chain().focus().toggleItalic().run(), Italic)}
        {btn(editor.isActive('underline'), 'Underline', () => editor.chain().focus().toggleUnderline().run(), UnderlineIcon)}
        {!minimal && btn(editor.isActive('heading', { level: 3 }), 'Subheading', () => editor.chain().focus().toggleHeading({ level: 3 }).run(), Heading2)}
        {btn(editor.isActive('bulletList'), 'Bulleted list', () => editor.chain().focus().toggleBulletList().run(), List)}
        {btn(editor.isActive('orderedList'), 'Numbered list', () => editor.chain().focus().toggleOrderedList().run(), ListOrdered)}
        {btn(editor.isActive('link'), 'Link', () => {
          const prev = editor.getAttributes('link').href as string | undefined;
          const href = window.prompt('Link address (https://…, /page, tel:…, mailto:…). Leave empty to remove.', prev ?? '');
          if (href === null) return;
          if (!href.trim()) return void editor.chain().focus().unsetLink().run();
          const ok = /^(https?:\/\/|\/|tel:|mailto:|#)/i.test(href.trim());
          if (!ok) return void window.alert('Use a full https:// address, a page path like /contact-us, tel: or mailto:.');
          editor.chain().focus().extendMarkRange('link').setLink({ href: href.trim() }).run();
        }, Link2)}
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}
