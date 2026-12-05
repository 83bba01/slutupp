'use client';

import { useId, useRef } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';

const extensions = [StarterKit.configure({
  blockquote: false,
  code: false,
  codeBlock: false,
  horizontalRule: false,
  strike: false,
  heading: { levels: [3, 4] },
  link: { openOnClick: false, protocols: ['mailto'] },
})];

export function RichTextEditor({ label, initialHtml = '' }: { label: string; initialHtml?: string }) {
  const labelId = useId();
  const field = useRef<HTMLInputElement>(null);
  const editor = useEditor({
    content: initialHtml,
    extensions,
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    editorProps: { attributes: { role: 'textbox', 'aria-labelledby': labelId, 'aria-multiline': 'true' } },
    onUpdate: ({ editor }) => {
      if (field.current) field.current.value = editor.isEmpty ? '' : editor.getHTML();
    },
  });

  function editLink() {
    if (!editor) return;
    const value = window.prompt('Länk till en webbsida eller e-postadress', editor.getAttributes('link').href ?? 'https://');
    if (value === null) return;
    const href = value.trim();
    if (!href) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }
    try {
      if (!['https:', 'http:', 'mailto:'].includes(new URL(href).protocol)) throw new Error();
    } catch {
      window.alert('Ange en giltig länk som börjar med https://, http:// eller mailto:.');
      return;
    }
    if (editor.state.selection.empty && !editor.isActive('link')) {
      editor.chain().focus().insertContent({ type: 'text', text: href, marks: [{ type: 'link', attrs: { href } }] }).run();
    } else {
      editor.chain().focus().extendMarkRange('link').setLink({ href }).run();
    }
  }

  return <div className="update-editor">
    <strong id={labelId}>{label}</strong>
    <input ref={field} type="hidden" name="body" defaultValue={initialHtml} />
    {editor && <div className="update-editor-tools" role="group" aria-label="Textformatering">
      <button type="button" aria-pressed={editor.isActive('heading', { level: 3 })} onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}>Rubrik</button>
      <button type="button" aria-pressed={editor.isActive('heading', { level: 4 })} onClick={() => editor.chain().focus().toggleHeading({ level: 4 }).run()}>Underrubrik</button>
      <button type="button" aria-pressed={editor.isActive('bold')} onClick={() => editor.chain().focus().toggleBold().run()}>Fetstil</button>
      <button type="button" aria-pressed={editor.isActive('italic')} onClick={() => editor.chain().focus().toggleItalic().run()}>Kursiv</button>
      <button type="button" aria-pressed={editor.isActive('underline')} onClick={() => editor.chain().focus().toggleUnderline().run()}><u>Understrykning</u></button>
      <button type="button" aria-pressed={editor.isActive('bulletList')} onClick={() => editor.chain().focus().toggleBulletList().run()}>Punktlista</button>
      <button type="button" aria-pressed={editor.isActive('orderedList')} onClick={() => editor.chain().focus().toggleOrderedList().run()}>Numrerad lista</button>
      <button type="button" aria-pressed={editor.isActive('link')} onClick={editLink}>Länk</button>
    </div>}
    <EditorContent editor={editor} />
  </div>;
}
