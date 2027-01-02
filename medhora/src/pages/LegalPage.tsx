import LegalLinks from '../components/LegalLinks';
import type { LegalBlock, LegalDocument } from '../content/legal.generated';

/** Renders the **bold** runs the documents use for lead-in words. */
function InlineText({ text }: { text: string }) {
  const parts = text.split('**');
  return <>{parts.map((part, index) => (index % 2 === 1 ? <strong key={index}>{part}</strong> : part))}</>;
}

function Blocks({ blocks }: { blocks: LegalBlock[] }) {
  return (
    <>
      {blocks.map((block, index) => (block.kind === 'paragraph'
        ? <p key={index}><InlineText text={block.text} /></p>
        : (
          <ul key={index}>
            {block.items.map((item, itemIndex) => <li key={itemIndex}><InlineText text={item} /></li>)}
          </ul>
        )))}
    </>
  );
}

export default function LegalPage({ document }: { document: LegalDocument }) {
  return (
    <main className="legal-page" aria-label={document.title}>
      <div className="container" style={{ maxWidth: '820px', padding: '40px 0 64px', lineHeight: 1.6 }}>
        <p className="eyebrow">MEDHORA</p>
        <h1>{document.title}</h1>
        {document.updated ? <p style={{ color: '#5d5470' }}>Last updated: {document.updated}</p> : null}
        <Blocks blocks={document.preamble} />
        {document.sections.map((section) => (
          <section key={section.heading}>
            <h2>{section.heading}</h2>
            <Blocks blocks={section.blocks} />
          </section>
        ))}
        <hr style={{ border: 0, borderTop: '1px solid #ebe5f2', margin: '28px 0 12px' }} />
        <LegalLinks />
        <p style={{ fontSize: '13px' }}><a href="/">Back to MEDHORA</a></p>
      </div>
    </main>
  );
}
