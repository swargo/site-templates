'use client';

import { Button, Dialog, DialogClose, Field, IconButton, Input, Prose, Stack } from '@swargo/design-system';
import { BoldIcon } from '@swargo/design-system/icons/BoldIcon';
import { CodeIcon } from '@swargo/design-system/icons/CodeIcon';
import { Heading2Icon } from '@swargo/design-system/icons/Heading2Icon';
import { Heading3Icon } from '@swargo/design-system/icons/Heading3Icon';
import { ItalicIcon } from '@swargo/design-system/icons/ItalicIcon';
import { LinkIcon } from '@swargo/design-system/icons/LinkIcon';
import { ListIcon } from '@swargo/design-system/icons/ListIcon';
import { ListOrderedIcon } from '@swargo/design-system/icons/ListOrderedIcon';
import { Redo2Icon } from '@swargo/design-system/icons/Redo2Icon';
import { SeparatorHorizontalIcon } from '@swargo/design-system/icons/SeparatorHorizontalIcon';
import { SquareCodeIcon } from '@swargo/design-system/icons/SquareCodeIcon';
import { StrikethroughIcon } from '@swargo/design-system/icons/StrikethroughIcon';
import { TextQuoteIcon } from '@swargo/design-system/icons/TextQuoteIcon';
import { UnderlineIcon } from '@swargo/design-system/icons/UnderlineIcon';
import { Undo2Icon } from '@swargo/design-system/icons/Undo2Icon';
import { UnlinkIcon } from '@swargo/design-system/icons/UnlinkIcon';
import Image from '@tiptap/extension-image';
import { Placeholder } from '@tiptap/extensions';
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { useImperativeHandle, useState, type ComponentProps, type Ref } from 'react';
import { PhotoPicker } from '@/components/PhotoPicker';
import styles from './RichTextEditor.module.css';

/** Read the body when it's needed (saving), rather than on every keystroke. */
export interface RichTextHandle {
  getHTML: () => string;
}

interface Props {
  ref?: Ref<RichTextHandle>;
  /** The body as HTML, when the editor opens (later changes come from typing). */
  initialHtml: string;
  /** Called on each change, without the HTML (e.g. to clear an error). */
  onInput?: () => void;
  /** Labels the writing area, like a field's label. */
  label: string;
  invalid?: boolean;
}

/**
 * The post body editor: headings, bold, italic, links, lists, quotes, code and images from
 * the media library. It writes HTML, which the server cleans before saving. Styled with
 * the design system's Prose, so it looks like the published post.
 */
export function RichTextEditor({ ref, initialHtml, onInput, label, invalid }: Props) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        // The post's title is its h1, so the body starts at h2.
        heading: { levels: [2, 3] },
        link: { openOnClick: false, autolink: true, defaultProtocol: 'https' },
      }),
      Image,
      Placeholder.configure({ placeholder: 'Write your post…' }),
    ],
    content: initialHtml,
    // Rendered on the server too: build the editor in the browser only, after hydrating.
    immediatelyRender: false,
    editorProps: { attributes: { 'aria-label': label, 'aria-multiline': 'true', role: 'textbox', class: styles.content! } },
    onUpdate: () => onInput?.(),
  });
  // Until the editor is built (just after the page loads), the body is still the initial one.
  useImperativeHandle(ref, () => ({ getHTML: () => (!editor ? initialHtml : editor.isEmpty ? '' : editor.getHTML()) }), [editor, initialHtml]);

  return (
    <div className={styles.editor} data-invalid={invalid || undefined}>
      {editor && <Toolbar editor={editor} />}
      <Prose size="lg">
        <EditorContent editor={editor} />
      </Prose>
    </div>
  );
}

function Toolbar({ editor }: { editor: Editor }) {
  // Re-renders the toolbar when the selection or formatting changes.
  const is = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      h2: e.isActive('heading', { level: 2 }),
      h3: e.isActive('heading', { level: 3 }),
      bold: e.isActive('bold'),
      italic: e.isActive('italic'),
      underline: e.isActive('underline'),
      strike: e.isActive('strike'),
      code: e.isActive('code'),
      link: e.isActive('link'),
      bulletList: e.isActive('bulletList'),
      orderedList: e.isActive('orderedList'),
      blockquote: e.isActive('blockquote'),
      codeBlock: e.isActive('codeBlock'),
      canUndo: e.can().undo(),
      canRedo: e.can().redo(),
    }),
  });
  const chain = () => editor.chain().focus();

  return (
    <div role="toolbar" aria-label="Formatting" className={styles.toolbar}>
      <Group>
        <Tool icon={Undo2Icon} label="Undo" disabled={!is.canUndo} onClick={() => chain().undo().run()} />
        <Tool icon={Redo2Icon} label="Redo" disabled={!is.canRedo} onClick={() => chain().redo().run()} />
      </Group>
      <Group>
        <Tool icon={Heading2Icon} label="Heading" pressed={is.h2} onClick={() => chain().toggleHeading({ level: 2 }).run()} />
        <Tool icon={Heading3Icon} label="Subheading" pressed={is.h3} onClick={() => chain().toggleHeading({ level: 3 }).run()} />
      </Group>
      <Group>
        <Tool icon={BoldIcon} label="Bold" pressed={is.bold} onClick={() => chain().toggleBold().run()} />
        <Tool icon={ItalicIcon} label="Italic" pressed={is.italic} onClick={() => chain().toggleItalic().run()} />
        <Tool icon={UnderlineIcon} label="Underline" pressed={is.underline} onClick={() => chain().toggleUnderline().run()} />
        <Tool icon={StrikethroughIcon} label="Strikethrough" pressed={is.strike} onClick={() => chain().toggleStrike().run()} />
        <Tool icon={CodeIcon} label="Inline code" pressed={is.code} onClick={() => chain().toggleCode().run()} />
      </Group>
      <Group>
        <LinkTool editor={editor} active={is.link} />
        <Tool icon={UnlinkIcon} label="Remove link" disabled={!is.link} onClick={() => chain().extendMarkRange('link').unsetLink().run()} />
      </Group>
      <Group>
        <Tool icon={ListIcon} label="Bulleted list" pressed={is.bulletList} onClick={() => chain().toggleBulletList().run()} />
        <Tool icon={ListOrderedIcon} label="Numbered list" pressed={is.orderedList} onClick={() => chain().toggleOrderedList().run()} />
        <Tool icon={TextQuoteIcon} label="Quote" pressed={is.blockquote} onClick={() => chain().toggleBlockquote().run()} />
        <Tool icon={SquareCodeIcon} label="Code block" pressed={is.codeBlock} onClick={() => chain().toggleCodeBlock().run()} />
        <Tool icon={SeparatorHorizontalIcon} label="Divider" onClick={() => chain().setHorizontalRule().run()} />
      </Group>
      <Group>
        <PhotoPicker
          selected={[]}
          max={1}
          title="Add a photo"
          triggerLabel="Photo"
          onChange={([id], library) => {
            const img = library.find((i) => i.id === id);
            if (img) chain().setImage({ src: img.url, alt: img.alt }).run();
          }}
        />
      </Group>
    </div>
  );
}

const Group = ({ children }: { children: React.ReactNode }) => (
  <Stack direction="row" gap={1} align="center" className={styles.group}>
    {children}
  </Stack>
);

/** A toolbar button; `pressed` marks formatting that's on at the cursor. */
function Tool({ pressed, ...rest }: Omit<ComponentProps<typeof IconButton>, 'variant' | 'size'> & { pressed?: boolean }) {
  return (
    <IconButton
      {...rest}
      variant="ghost"
      size="sm"
      aria-pressed={pressed}
      className={styles.tool}
      // Keep the text selection: the button acts on it.
      onMouseDown={(e) => e.preventDefault()}
    />
  );
}

/** Adds or edits the link on the selected text. */
function LinkTool({ editor, active }: { editor: Editor; active: boolean }) {
  const [href, setHref] = useState('');
  const apply = () => {
    const url = href.trim();
    const chain = editor.chain().focus().extendMarkRange('link');
    if (!url) chain.unsetLink().run();
    else chain.setLink({ href: /^(https?:|mailto:|tel:|\/|#)/.test(url) ? url : `https://${url}` }).run();
  };
  return (
    <Dialog
      title={active ? 'Edit link' : 'Add a link'}
      description="Select the words to link first. Leave the address empty to remove the link."
      size="sm"
      onOpenChange={(open) => open && setHref(editor.getAttributes('link').href ?? '')}
      trigger={<Tool icon={LinkIcon} label={active ? 'Edit link' : 'Link'} pressed={active} />}
      footer={
        <Stack direction="row" gap={3} justify="end">
          <DialogClose>
            <Button variant="secondary">Cancel</Button>
          </DialogClose>
          <DialogClose>
            <Button onClick={apply}>Save link</Button>
          </DialogClose>
        </Stack>
      }
    >
      <Field label="Address" hint="A web address like example.com, or an email like mailto:hi@example.com.">
        <Input value={href} onChange={(e) => setHref(e.target.value)} inputMode="url" autoComplete="off" />
      </Field>
    </Dialog>
  );
}
