'use client';
import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { EditorContent, useEditor, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import TextAlign from '@tiptap/extension-text-align';
import Image from '@tiptap/extension-image';
import { NodeSelection } from '@tiptap/pm/state';
import {
  AlignCenter, AlignLeft, Bold, Braces, Eye, Heading2, Heading3, ImageIcon, Italic, Link2, List, ListOrdered, Loader2, MousePointerClick,
  Pilcrow, Redo2, Send, Smile, Underline as UnderlineIcon, Undo2, AlertCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import type { EmailContent } from '@/lib/email/compose';
import { fieldsForContext, sampleValues, type MergeContextKind, type MergeFieldDef } from '@/lib/email/merge-fields';
import { isHttpsImage, resolveUrl, validateTemplate } from '@/lib/email/template';
import { sendTestEmailAction } from '@/lib/email/actions';
import { EmailButton } from './email-button-extension';
import { EmailPreviewModal } from './email-preview-modal';
import { NativeSelect } from './native-select';
import { SentEmailPreviewButton } from './sent-email-preview';
import { JobStatusBadge } from './status-badge';

export type EmailDraft = EmailContent;
export type TeamMemberOption = { id: string; email: string; name: string | null };

const EMOJIS = ['😀', '😊', '😄', '😉', '🙌', '👍', '👏', '🙏', '🎉', '🚀', '✨', '⭐', '🔥', '💪', '✅', '☑️', '📞', '📧', '📅', '⏰', '📍', '🏠', '🏡', '🚗', '🧽', '🧼', '💦', '💧', '🌿', '☀️', '🌧️', '❤️', '💙', '👋', '😎', '🤝', '💯', '1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '➡️', '⬇️', '💲', '🎁'];

const EDITOR_CLASS = [
  'min-h-[260px] px-4 py-3 text-[15px] leading-relaxed text-slate-800 outline-none',
  '[&_p]:my-2 [&_h2]:mt-3 [&_h2]:mb-2 [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-[#203056] [&_h3]:mt-3 [&_h3]:mb-2 [&_h3]:text-lg [&_h3]:font-bold [&_h3]:text-[#203056]',
  '[&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_a]:text-blue-700 [&_a]:underline [&_img]:my-2 [&_img]:max-w-full [&_img]:rounded-md',
  '[&_[data-email-button]]:my-3 [&_[data-email-button]]:cursor-pointer [&_.email-button-pill]:inline-block [&_.email-button-pill]:rounded-lg [&_.email-button-pill]:bg-[#203056] [&_.email-button-pill]:px-6 [&_.email-button-pill]:py-3 [&_.email-button-pill]:font-semibold [&_.email-button-pill]:text-white',
  '[&_.ProseMirror-selectednode_.email-button-pill]:ring-2 [&_.ProseMirror-selectednode_.email-button-pill]:ring-blue-400 [&_.ProseMirror-selectednode]:outline-none',
].join(' ');

const isEmail = (s: string) => /^[^@\s<>"]+@[^@\s<>"]+\.[^@\s<>"]+$/.test(s.trim());

export function EmailEditor({
  value,
  onChange,
  mergeKind,
  members,
  currentMemberId,
  defaults,
  showCategory = false,
  showReplyToCustomer = false,
  sampleTo,
  formKey,
}: {
  value: EmailDraft;
  onChange: (v: EmailDraft) => void;
  mergeKind: MergeContextKind;
  members: TeamMemberOption[];
  currentMemberId: string;
  defaults: { senderName: string; senderEmail: string | null; replyTo: string | null };
  showCategory?: boolean;
  showReplyToCustomer?: boolean;
  sampleTo?: string;
  formKey?: string;
}) {
  const latest = useRef(value);
  useEffect(() => {
    latest.current = value;
  }, [value]);
  const set = (patch: Partial<EmailDraft>) => onChange({ ...latest.current, ...patch });

  const editor = useEditor({
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
        codeBlock: false,
        code: false,
        link: { openOnClick: false, autolink: true, protocols: ['tel', 'mailto'], HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' } },
      }),
      TextAlign.configure({ types: ['heading', 'paragraph', 'emailButton'], alignments: ['left', 'center', 'right'] }),
      Image.configure({ inline: false, allowBase64: false }),
      EmailButton,
    ],
    content: (value.doc as object) ?? { type: 'doc', content: [] },
    editorProps: { attributes: { class: EDITOR_CLASS, 'aria-label': 'Email body' } },
    // ProseMirror attrs are null-prototype objects, which can't be passed to server actions:
    // store a plain JSON copy.
    onUpdate: ({ editor }) => set({ doc: JSON.parse(JSON.stringify(editor.getJSON())) }),
  });

  const issues = useMemo(() => {
    const list = validateTemplate({ subject: value.subject, preheader: value.preheader, doc: value.doc }, mergeKind).map((i) => `${i.where}: ${i.message}`);
    if (value.replyTo && !isEmail(value.replyTo)) list.push('Reply-to: enter a valid email address or leave it blank.');
    return list;
  }, [value.subject, value.preheader, value.doc, value.replyTo, mergeKind]);

  const fields = fieldsForContext(mergeKind);
  const subjectRef = useRef<HTMLInputElement>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const insertIntoSubject = (key: string) => {
    const el = subjectRef.current;
    const token = `{{${key}}}`;
    const s = value.subject ?? '';
    const pos = el?.selectionStart ?? s.length;
    set({ subject: s.slice(0, pos) + token + s.slice(el?.selectionEnd ?? pos) });
  };

  return (
    <div className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid gap-1.5 sm:col-span-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="email-subject">Subject</Label>
            {fields.length > 0 && <FieldMenu fields={fields} onPick={insertIntoSubject} label="Insert field" small />}
          </div>
          <Input id="email-subject" ref={subjectRef} value={value.subject} maxLength={300} onChange={(e) => set({ subject: e.target.value })} placeholder="e.g. Thanks for your inquiry!" />
        </div>
        <div className="grid gap-1.5 sm:col-span-2">
          <Label htmlFor="email-preheader">Preview text <span className="font-normal text-slate-400">(optional — shown after the subject in most inboxes)</span></Label>
          <Input id="email-preheader" value={value.preheader ?? ''} maxLength={300} onChange={(e) => set({ preheader: e.target.value })} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="email-sender">Sender name <span className="font-normal text-slate-400">(optional)</span></Label>
          <Input id="email-sender" value={value.senderName ?? ''} maxLength={100} placeholder={defaults.senderName} onChange={(e) => set({ senderName: e.target.value })} />
          <p className="text-xs text-slate-500">Sent from {defaults.senderEmail ?? 'the sender email in Settings → Email'}.</p>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="email-replyto">Reply-to <span className="font-normal text-slate-400">(optional)</span></Label>
          <Input id="email-replyto" type="email" value={value.replyTo ?? ''} placeholder={defaults.replyTo ?? 'Default reply-to address'} onChange={(e) => set({ replyTo: e.target.value })} aria-invalid={!!value.replyTo && !isEmail(value.replyTo)} />
        </div>
      </div>

      {showReplyToCustomer && (
        <label className="flex items-start gap-3 rounded-lg border border-slate-200 p-3">
          <Switch checked={!!value.replyToCustomer} onCheckedChange={(c) => set({ replyToCustomer: c })} className="mt-0.5" />
          <span className="text-sm">
            <span className="font-medium text-slate-900">Reply goes to the customer</span>
            <span className="block text-slate-500">When you hit “Reply” on this notification, your reply is addressed to the person who filled out the form (when they gave an email).</span>
          </span>
        </label>
      )}

      {showCategory && (
        <fieldset className="grid gap-2">
          <legend className="mb-1 text-sm font-medium text-slate-900">Email type</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {(['transactional', 'promotional'] as const).map((c) => (
              <label key={c} className={cn('flex cursor-pointer items-start gap-2 rounded-lg border p-3 text-sm', value.category === c ? 'border-[#203056] bg-[#203056]/[0.04]' : 'border-slate-200')}>
                <input type="radio" name="email-category" className="mt-1" checked={value.category === c} onChange={() => set({ category: c })} />
                <span>
                  <span className="font-medium text-slate-900">{c === 'transactional' ? 'Service email' : 'Promotional email'}</span>
                  <span className="block text-slate-500">
                    {c === 'transactional'
                      ? 'About a request the person made (confirmations, next steps, follow-ups on their quote).'
                      : 'Marketing, offers or newsletters. Adds an unsubscribe link and your mailing address; people who unsubscribed won’t get it.'}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        {editor && <Toolbar editor={editor} fields={fields} />}
        <EditorContent editor={editor} />
      </div>

      {issues.length > 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900" role="status">
          <p className="mb-1 flex items-center gap-1.5 font-medium"><AlertCircle className="size-4" /> Fix before saving</p>
          <ul className="list-disc pl-5">{issues.map((i) => <li key={i}>{i}</li>)}</ul>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
        <Button type="button" size="lg" onClick={() => setPreviewOpen(true)}>
          <Eye /> Preview Email
        </Button>
        <TestSender content={value} mergeKind={mergeKind} members={members} currentMemberId={currentMemberId} formKey={formKey} disabled={issues.length > 0} />
      </div>

      <EmailPreviewModal open={previewOpen} onOpenChange={setPreviewOpen} content={value} mergeKind={mergeKind} sampleTo={sampleTo} />
    </div>
  );
}

function FieldMenu({ fields, onPick, label, small }: { fields: MergeFieldDef[]; onPick: (key: string) => void; label: string; small?: boolean }) {
  const groups = Array.from(new Set(fields.map((f) => f.group)));
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button type="button" variant={small ? 'ghost' : 'outline'} size="sm" />}>
        <Braces /> {label}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-80 w-72 overflow-y-auto">
        {groups.map((g) => (
          <DropdownMenuGroup key={g}>
            <DropdownMenuLabel>{g}</DropdownMenuLabel>
            {fields.filter((f) => f.group === g).map((f) => (
              <DropdownMenuItem key={f.key} onClick={() => onPick(f.key)}>
                <span className="flex flex-col">
                  <span>{f.label}</span>
                  <span className="text-xs text-slate-400">{`{{${f.key}}}`}</span>
                </span>
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function TB({ active, onClick, label, children, disabled }: { active?: boolean; onClick: () => void; label: string; children: React.ReactNode; disabled?: boolean }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      className={cn('inline-flex size-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100 disabled:opacity-40', active && 'bg-slate-200 text-slate-900')}
    >
      {children}
    </button>
  );
}

type UrlDialog = null | { kind: 'link'; href: string } | { kind: 'button'; label: string; href: string; editing: boolean } | { kind: 'image'; src: string; alt: string };

function Toolbar({ editor, fields }: { editor: Editor; fields: MergeFieldDef[] }) {
  const [dialog, setDialog] = useState<UrlDialog>(null);
  const [err, setErr] = useState<string | null>(null);
  const samples = useMemo(() => sampleValues('internal_notification'), []);
  const sel = editor.state.selection;
  const buttonSelected = sel instanceof NodeSelection && sel.node.type.name === 'emailButton';

  const checkUrl = (u: string) => !!resolveUrl(u.trim(), { ...samples, ...sampleValues('automation_form') });

  const apply = () => {
    if (!dialog) return;
    setErr(null);
    if (dialog.kind === 'link') {
      if (!dialog.href.trim()) {
        editor.chain().focus().extendMarkRange('link').unsetLink().run();
        return setDialog(null);
      }
      if (!checkUrl(dialog.href)) return setErr('Enter a full address starting with https://, mailto: or tel:');
      const href = dialog.href.trim();
      if (editor.state.selection.empty && !editor.isActive('link')) editor.chain().focus().insertContent({ type: 'text', text: href, marks: [{ type: 'link', attrs: { href } }] }).run();
      else editor.chain().focus().extendMarkRange('link').setLink({ href }).run();
    } else if (dialog.kind === 'button') {
      if (!dialog.label.trim()) return setErr('Add the button text.');
      if (!checkUrl(dialog.href)) return setErr('Enter a full address starting with https://, mailto: or tel:');
      const attrs = { label: dialog.label.trim(), href: dialog.href.trim() };
      if (dialog.editing) editor.chain().focus().updateAttributes('emailButton', attrs).run();
      else editor.chain().focus().insertEmailButton(attrs).run();
    } else {
      if (!isHttpsImage(dialog.src.trim())) return setErr('Images must use a secure web address starting with https://');
      editor.chain().focus().setImage({ src: dialog.src.trim(), alt: dialog.alt.trim() }).run();
    }
    setDialog(null);
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-0.5 border-b border-slate-200 bg-slate-50 px-2 py-1">
        <TB label="Bold" active={editor.isActive('bold')} onClick={() => editor.chain().focus().toggleBold().run()}><Bold className="size-4" /></TB>
        <TB label="Italic" active={editor.isActive('italic')} onClick={() => editor.chain().focus().toggleItalic().run()}><Italic className="size-4" /></TB>
        <TB label="Underline" active={editor.isActive('underline')} onClick={() => editor.chain().focus().toggleUnderline().run()}><UnderlineIcon className="size-4" /></TB>
        <span className="mx-1 h-5 w-px bg-slate-200" />
        <TB label="Large heading" active={editor.isActive('heading', { level: 2 })} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}><Heading2 className="size-4" /></TB>
        <TB label="Small heading" active={editor.isActive('heading', { level: 3 })} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}><Heading3 className="size-4" /></TB>
        <TB label="Paragraph" active={editor.isActive('paragraph')} onClick={() => editor.chain().focus().setParagraph().run()}><Pilcrow className="size-4" /></TB>
        <TB label="Bulleted list" active={editor.isActive('bulletList')} onClick={() => editor.chain().focus().toggleBulletList().run()}><List className="size-4" /></TB>
        <TB label="Numbered list" active={editor.isActive('orderedList')} onClick={() => editor.chain().focus().toggleOrderedList().run()}><ListOrdered className="size-4" /></TB>
        <span className="mx-1 h-5 w-px bg-slate-200" />
        <TB label="Align left" active={editor.isActive({ textAlign: 'left' })} onClick={() => editor.chain().focus().setTextAlign('left').run()}><AlignLeft className="size-4" /></TB>
        <TB label="Align center" active={editor.isActive({ textAlign: 'center' })} onClick={() => editor.chain().focus().setTextAlign('center').run()}><AlignCenter className="size-4" /></TB>
        <span className="mx-1 h-5 w-px bg-slate-200" />
        <TB label="Link" active={editor.isActive('link')} onClick={() => { setErr(null); setDialog({ kind: 'link', href: String(editor.getAttributes('link').href ?? '') }); }}><Link2 className="size-4" /></TB>
        <TB
          label={buttonSelected ? 'Edit button' : 'Insert button'}
          active={buttonSelected}
          onClick={() => {
            setErr(null);
            if (buttonSelected) setDialog({ kind: 'button', label: String(sel.node.attrs.label ?? ''), href: String(sel.node.attrs.href ?? ''), editing: true });
            else setDialog({ kind: 'button', label: 'Call us now', href: 'tel:{{business.phone_digits}}', editing: false });
          }}
        >
          <MousePointerClick className="size-4" />
        </TB>
        <TB label="Image" onClick={() => { setErr(null); setDialog({ kind: 'image', src: '', alt: '' }); }}><ImageIcon className="size-4" /></TB>
        <Popover>
          <PopoverTrigger render={<button type="button" title="Emoji" aria-label="Emoji" className="inline-flex size-8 items-center justify-center rounded-md text-slate-600 hover:bg-slate-100" />}>
            <Smile className="size-4" />
          </PopoverTrigger>
          <PopoverContent className="w-72 p-2">
            <div className="grid grid-cols-8 gap-1">
              {EMOJIS.map((e) => (
                <button key={e} type="button" className="rounded p-1 text-lg hover:bg-slate-100" onClick={() => editor.chain().focus().insertContent(e).run()} aria-label={`Insert ${e}`}>{e}</button>
              ))}
            </div>
          </PopoverContent>
        </Popover>
        <span className="mx-1 h-5 w-px bg-slate-200" />
        <TB label="Undo" disabled={!editor.can().undo()} onClick={() => editor.chain().focus().undo().run()}><Undo2 className="size-4" /></TB>
        <TB label="Redo" disabled={!editor.can().redo()} onClick={() => editor.chain().focus().redo().run()}><Redo2 className="size-4" /></TB>
        {fields.length > 0 && (
          <div className="ml-auto">
            <FieldMenu fields={fields} label="Insert field" onPick={(k) => editor.chain().focus().insertContent(`{{${k}}}`).run()} />
          </div>
        )}
      </div>

      <Dialog open={!!dialog} onOpenChange={(o) => !o && setDialog(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{dialog?.kind === 'link' ? 'Link' : dialog?.kind === 'button' ? (dialog.editing ? 'Edit button' : 'Insert button') : 'Insert image'}</DialogTitle>
            <DialogDescription>
              {dialog?.kind === 'image' ? 'Paste the web address of an image (https://…).' : 'Use a web address (https://…), an email (mailto:…) or a phone number (tel:…). Fields like tel:{{business.phone_digits}} work too.'}
            </DialogDescription>
          </DialogHeader>
          <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); apply(); }}>
            {dialog?.kind === 'button' && (
              <div className="grid gap-1.5">
                <Label htmlFor="btn-label">Button text</Label>
                <Input id="btn-label" value={dialog.label} maxLength={80} onChange={(e) => setDialog({ ...dialog, label: e.target.value })} autoFocus />
              </div>
            )}
            {dialog && dialog.kind !== 'image' && (
              <div className="grid gap-1.5">
                <Label htmlFor="url-input">Link address</Label>
                <Input id="url-input" value={dialog.href} onChange={(e) => setDialog({ ...dialog, href: e.target.value })} placeholder="https://" autoFocus={dialog.kind === 'link'} />
                {fields.some((f) => f.url || f.key === 'business.phone_digits') && (
                  <div className="flex flex-wrap gap-1">
                    {fields.filter((f) => f.url).map((f) => (
                      <button key={f.key} type="button" className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600 hover:bg-slate-200" onClick={() => setDialog({ ...dialog, href: `{{${f.key}}}` })}>{f.label}</button>
                    ))}
                    <button type="button" className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600 hover:bg-slate-200" onClick={() => setDialog({ ...dialog, href: 'tel:{{business.phone_digits}}' })}>Call the business</button>
                  </div>
                )}
              </div>
            )}
            {dialog?.kind === 'image' && (
              <>
                <div className="grid gap-1.5">
                  <Label htmlFor="img-src">Image address</Label>
                  <Input id="img-src" value={dialog.src} onChange={(e) => setDialog({ ...dialog, src: e.target.value })} placeholder="https://" autoFocus />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="img-alt">Description (for people who can’t see images)</Label>
                  <Input id="img-alt" value={dialog.alt} maxLength={200} onChange={(e) => setDialog({ ...dialog, alt: e.target.value })} />
                </div>
              </>
            )}
            {err && <p className="text-sm text-red-600" role="alert">{err}</p>}
            <DialogFooter>
              {dialog?.kind === 'link' && editor.isActive('link') && (
                <Button type="button" variant="ghost" onClick={() => { editor.chain().focus().extendMarkRange('link').unsetLink().run(); setDialog(null); }}>Remove link</Button>
              )}
              {dialog?.kind === 'button' && dialog.editing && (
                <Button type="button" variant="ghost" onClick={() => { editor.chain().focus().deleteSelection().run(); setDialog(null); }}>Remove button</Button>
              )}
              <Button type="button" variant="outline" onClick={() => setDialog(null)}>Cancel</Button>
              <Button type="submit">{dialog?.kind === 'button' && dialog.editing ? 'Update' : 'Insert'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

function TestSender({ content, mergeKind, members, currentMemberId, formKey, disabled }: { content: EmailDraft; mergeKind: MergeContextKind; members: TeamMemberOption[]; currentMemberId: string; formKey?: string; disabled?: boolean }) {
  const [to, setTo] = useState(currentMemberId);
  const [pending, start] = useTransition();
  const [result, setResult] = useState<{ jobId: string; status: string; reason: string | null; to: string } | null>(null);
  const send = () =>
    start(async () => {
      const r = await sendTestEmailAction({ content, mergeKind, memberId: to, formKey: formKey ?? null });
      if (!r.ok) return void toast.error(r.error);
      setResult(r.data!);
      if (r.data!.status === 'sent') toast.success(`Test email sent to ${r.data!.to}`);
      else toast.message(`Test email ${r.data!.status}`, { description: r.data!.reason ?? undefined });
    });
  return (
    <div className="flex flex-wrap items-center gap-2">
      <NativeSelect value={to} onChange={(e) => setTo(e.target.value)} aria-label="Send test to" className="max-w-[240px]">
        {members.map((m) => (
          <option key={m.id} value={m.id}>{m.id === currentMemberId ? `Me (${m.email})` : m.name ? `${m.name} (${m.email})` : m.email}</option>
        ))}
      </NativeSelect>
      <Button type="button" variant="outline" onClick={send} disabled={pending || disabled} title={disabled ? 'Fix the issues above first' : undefined}>
        {pending ? <Loader2 className="animate-spin" /> : <Send />} Send test email
      </Button>
      {result && (
        <span className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
          <JobStatusBadge status={result.status} />
          {result.reason && <span className="text-slate-500">{result.reason}</span>}
          <SentEmailPreviewButton jobId={result.jobId} label="View test" />
        </span>
      )}
    </div>
  );
}
