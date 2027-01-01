import { useCallback, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { featuresApi, type Pet } from '../lib/featuresApi';
import './PetShopView.css';

type Props = {
  user: User;
  onCoinsChanged?: (coins: number) => void;
};

export default function PetShopView({ user, onCoinsChanged }: Props) {
  const [coins, setCoins] = useState(0);
  const [calmMinutes, setCalmMinutes] = useState(0);
  const [pets, setPets] = useState<Pet[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [buyingId, setBuyingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await featuresApi.rewards(user);
      setCoins(data.coins);
      setCalmMinutes(data.calmMinutesThisWeek);
      setPets(data.pets);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load the pet shop.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void load();
  }, [load]);

  async function adopt(pet: Pet) {
    setBuyingId(pet.id);
    setError('');
    setNotice('');
    try {
      const result = await featuresApi.buyPet(user, pet.id);
      setPets((current) => current.map((item) => (item.id === pet.id ? { ...item, owned: result.owned } : item)));
      setCoins(result.coins);
      onCoinsChanged?.(result.coins);
      setNotice(`${pet.name} is now in your care.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : `Could not adopt ${pet.name} right now.`);
    } finally {
      setBuyingId(null);
    }
  }

  return (
    <div className="mh-pets-page">
      <div className="mh-page-heading">
        <p className="mh-eyebrow">LOOK AFTER A FRIEND</p>
        <h1>Pet shop</h1>
        <p>Coins come from finishing practice questions and calm breaks — spend them on a companion to look after.</p>
      </div>

      <section className="mh-pets-wallet" aria-label="Your coins">
        <div className="mh-pets-wallet-item">
          <span>Coins</span>
          <strong>{coins}</strong>
        </div>
        <div className="mh-pets-wallet-item">
          <span>Calm minutes this week</span>
          <strong>{calmMinutes}</strong>
        </div>
        <p className="mh-pets-wallet-note">
          Every finished practice question and calm break adds to your coins. Adopting a pet spends coins, never progress.
        </p>
      </section>

      {notice ? (
        <p className="mh-pets-notice" role="status" aria-live="polite">
          {notice}
        </p>
      ) : null}

      {error ? (
        <p className="mh-error mh-pets-error" role="alert">
          {error}
        </p>
      ) : null}

      {loading ? (
        <section className="mh-card mh-pets-loading" aria-busy="true">
          <p className="mh-muted">Loading the pet shop…</p>
        </section>
      ) : null}

      {!loading && !error && pets.length === 0 ? (
        <section className="mh-card mh-pets-loading">
          <div className="mh-empty-inline">
            <span aria-hidden="true">♡</span>
            <div>
              <strong>No pets are waiting right now</strong>
              <p>New companions will appear here. Keep practising and doing calm breaks to build your coins.</p>
            </div>
          </div>
        </section>
      ) : null}

      {!loading && pets.length > 0 ? (
        <div className="mh-pets-grid">
          {pets.map((pet) => (
            <article className={`mh-pets-card${pet.owned ? ' is-owned' : ''}`} key={pet.id}>
              <span className="mh-pets-emoji" aria-hidden="true">
                {pet.emoji}
              </span>
              <h2>{pet.name}</h2>
              <p>{pet.blurb}</p>
              <div className="mh-pets-foot">
                <span className="mh-pets-price">{pet.price} coins</span>
                {pet.owned ? (
                  <button type="button" className="mh-pets-owned" disabled>
                    In your care
                  </button>
                ) : (
                  <button
                    type="button"
                    className="mh-button-primary mh-pets-buy"
                    onClick={() => void adopt(pet)}
                    disabled={buyingId !== null}
                  >
                    {buyingId === pet.id ? 'Adopting…' : `Adopt for ${pet.price} coins`}
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      ) : null}
    </div>
  );
}
