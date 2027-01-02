import { PRIVACY_PATH, TERMS_PATH } from '../lib/legal';

type Props = {
  /** A short sentence before the two links, when the screen needs one. */
  lead?: string;
};

export default function LegalLinks({ lead }: Props) {
  return (
    <p className="legal-links" style={{ margin: '10px 0', fontSize: '13px', color: '#5d5470' }}>
      {lead ? `${lead} ` : null}
      <a href={PRIVACY_PATH}>Privacy notice</a>
      <span aria-hidden="true"> · </span>
      <a href={TERMS_PATH}>Terms of use</a>
    </p>
  );
}
