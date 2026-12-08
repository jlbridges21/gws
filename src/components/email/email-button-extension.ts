import { Node, mergeAttributes } from '@tiptap/core';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    emailButton: {
      insertEmailButton: (attrs: { label: string; href: string }) => ReturnType;
    };
  }
}

/** Custom block node rendered as a "bulletproof" table button in emails. */
export const EmailButton = Node.create({
  name: 'emailButton',
  group: 'block',
  atom: true,
  selectable: true,
  draggable: true,
  addAttributes() {
    return {
      label: { default: 'Button', parseHTML: (el) => el.getAttribute('data-label'), renderHTML: (a) => ({ 'data-label': a.label }) },
      href: { default: '', parseHTML: (el) => el.getAttribute('data-href'), renderHTML: (a) => ({ 'data-href': a.href }) },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-email-button]' }];
  },
  renderHTML({ node, HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, { 'data-email-button': '', class: 'email-button-node', title: `Button → ${node.attrs.href}` }),
      ['span', { class: 'email-button-pill' }, String(node.attrs.label ?? '')],
    ];
  },
  addCommands() {
    return {
      insertEmailButton:
        (attrs) =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs }),
    };
  },
});
