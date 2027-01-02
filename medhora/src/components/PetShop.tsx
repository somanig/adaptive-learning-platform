import { useCallback, useEffect, useState } from 'react';
import {
  adoptPet, careForPet, equipPetItem, fetchPets, friendlyError, newRequestId, purchasePetItem,
  setActivePet, WorldRequestError, type PetPayload, type WorldProps,
} from '../lib/worldApi';
import type { CareActionId } from '../../shared/world';

function petFace(petId: string) {
  if (petId === 'pip') return '🦦';
  if (petId === 'nimbus') return '🐱';
  return '🦊';
}

export default function PetShop({ user, wallet, onWalletChange, onToast, onNavigate }: WorldProps) {
  const [data, setData] = useState<PetPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [purchaseIds] = useState(() => new Map<string, string>());

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const payload = await fetchPets(user);
      setData(payload);
      onWalletChange(payload.wallet);
    } catch (cause) {
      setError(friendlyError(cause));
    } finally {
      setLoading(false);
    }
  }, [user, onWalletChange]);

  useEffect(() => { void load(); }, [load]);

  function handlePoints(cause: unknown) {
    if (cause instanceof WorldRequestError && typeof cause.body.balance === 'number') {
      onWalletChange({ ...(wallet ?? { balance: 0, lifetimeEarned: 0, lifetimeSpent: 0 }), balance: cause.body.balance });
    }
    onToast(friendlyError(cause));
  }

  async function adopt(petId: string) {
    setBusy(`adopt-${petId}`);
    try {
      const result = await adoptPet(user, petId);
      onWalletChange({ ...(wallet ?? { balance: 0, lifetimeEarned: 0, lifetimeSpent: 0 }), balance: result.balance });
      onToast('Your new pet has arrived.');
      await load();
    } catch (cause) {
      handlePoints(cause);
    } finally {
      setBusy('');
    }
  }

  async function buy(itemId: string) {
    const requestId = purchaseIds.get(itemId) ?? newRequestId();
    purchaseIds.set(itemId, requestId);
    setBusy(`buy-${itemId}`);
    try {
      const result = await purchasePetItem(user, itemId, requestId);
      purchaseIds.delete(itemId);
      onWalletChange({ ...(wallet ?? { balance: 0, lifetimeEarned: 0, lifetimeSpent: 0 }), balance: result.balance });
      onToast(result.charged > 0 ? `Bought for ${result.charged} points.` : 'Already bought.');
      await load();
    } catch (cause) {
      handlePoints(cause);
    } finally {
      setBusy('');
    }
  }

  async function care(action: CareActionId) {
    if (!data?.activePet) return;
    setBusy(`care-${action}`);
    try {
      const result = await careForPet(user, data.activePet.petId, action);
      onWalletChange({ ...(wallet ?? { balance: 0, lifetimeEarned: 0, lifetimeSpent: 0 }), balance: result.balance });
      onToast(result.message);
      await load();
    } catch (cause) {
      handlePoints(cause);
    } finally {
      setBusy('');
    }
  }

  async function choose(petId: string) {
    setBusy(`pet-${petId}`);
    try {
      await setActivePet(user, petId);
      await load();
    } catch (cause) {
      onToast(friendlyError(cause));
    } finally {
      setBusy('');
    }
  }

  async function equip(itemId: string) {
    setBusy(`equip-${itemId}`);
    try {
      await equipPetItem(user, itemId);
      onToast('Your pet is wearing it now.');
      await load();
    } catch (cause) {
      onToast(friendlyError(cause));
    } finally {
      setBusy('');
    }
  }

  const balance = wallet?.balance ?? data?.wallet.balance ?? 0;
  const activePet = data?.activePet ?? null;
  const ownedIds = new Set((data?.pets ?? []).map((pet) => pet.petId));
  const bag = new Map((data?.inventory ?? []).map((entry) => [entry.itemId, entry]));

  return (
    <div className="w-page">
      <div className="w-page-heading">
        <div>
          <p className="mh-eyebrow">CARE AND COMPANY</p>
          <h1>Pet shop</h1>
          <p>Spend points on your companion. Every purchase is taken from the same wallet as your practice points.</p>
        </div>
        <button className="w-button-soft" onClick={() => onNavigate('Practice')}>Earn more points</button>
      </div>

      <div className="w-wallet-strip">
        <span className="w-wallet-coin" aria-hidden="true">◉</span>
        <div><strong>{balance} points</strong><small>Purchases are checked and recorded on the server.</small></div>
        {data && <span className="w-wallet-note">Care today: {data.careToday} of {data.careLimit}</span>}
      </div>

      {loading && <p className="w-status" role="status">Opening the pet shop…</p>}
      {error && <div className="w-notice is-error" role="alert"><strong>The pet shop is unavailable</strong><p>{error}</p><button className="w-button-soft" onClick={() => void load()}>Try again</button></div>}

      {!loading && !error && data && (
        <>
          <div className="w-pet-grid">
            <section className="w-card w-pet-card" aria-labelledby="w-pet-title">
              <div className="w-section-heading">
                <div><p className="mh-eyebrow">YOUR COMPANION</p><h2 id="w-pet-title">{activePet ? activePet.name : 'Choose your first pet'}</h2></div>
                {activePet && <span className="w-tag">{activePet.mood}</span>}
              </div>

              {activePet ? (
                <>
                  <div className="w-pet-stage" aria-hidden="true">
                    <span className={`w-pet-face ${activePet.happiness < 40 ? 'is-quiet' : ''}`}>{petFace(activePet.petId)}</span>
                    {bag.get('violet-scarf') && bag.get('violet-scarf')!.equipped && <span className="w-pet-scarf">🧣</span>}
                    {bag.get('cozy-cushion') && <span className="w-pet-cushion">🛋️</span>}
                  </div>
                  <div className="w-mood">
                    <div className="w-mood-track"><span style={{ width: `${activePet.happiness}%` }} /></div>
                    <small>Happiness {activePet.happiness} of 100</small>
                  </div>
                  <div className="w-care-grid">
                    {data.careActions.map((action) => (
                      <button
                        key={action.id}
                        type="button"
                        className="w-care-button"
                        disabled={busy === `care-${action.id}`}
                        onClick={() => void care(action.id)}
                      >
                        <strong>{action.name}</strong>
                        <small>{action.blurb}</small>
                      </button>
                    ))}
                  </div>
                  {data.pets.length > 1 && (
                    <div className="w-pet-switch">
                      {data.pets.map((pet) => (
                        <button
                          key={pet.petId}
                          type="button"
                          className={pet.active ? 'is-active' : ''}
                          disabled={pet.active || busy === `pet-${pet.petId}`}
                          onClick={() => void choose(pet.petId)}
                        >
                          <span aria-hidden="true">{petFace(pet.petId)}</span>{pet.name.split(' ')[0]}
                        </button>
                      ))}
                    </div>
                  )}
                  {data.recentCare.length > 0 && (
                    <ul className="w-list w-care-log">
                      {data.recentCare.slice(0, 4).map((entry) => (
                        <li key={entry.id}>
                          <span aria-hidden="true">♡</span>
                          <div>
                            <strong>{data.careActions.find((action) => action.id === entry.action)?.name ?? 'Care'}</strong>
                            <small>Happiness {entry.happinessAfter} of 100</small>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              ) : (
                <div className="w-adopt-grid">
                  {data.catalog.map((pet) => (
                    <article key={pet.id} className="w-adopt-card">
                      <span className="w-pet-face" aria-hidden="true">{petFace(pet.id)}</span>
                      <strong>{pet.name}</strong>
                      <p>{pet.blurb}</p>
                      <button
                        type="button"
                        className={pet.price === 0 ? 'w-button-primary' : 'w-button-soft'}
                        disabled={busy === `adopt-${pet.id}` || balance < pet.price}
                        onClick={() => void adopt(pet.id)}
                      >
                        {busy === `adopt-${pet.id}`
                          ? 'Adopting…'
                          : pet.price === 0
                            ? 'Adopt for free'
                            : balance >= pet.price
                              ? `Adopt · ${pet.price} pts`
                              : `Need ${pet.price - balance} more pts`}
                      </button>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section className="w-card" aria-labelledby="w-shop-title">
              <div className="w-section-heading">
                <div><p className="mh-eyebrow">SHOP</p><h2 id="w-shop-title">Things to buy</h2></div>
                <span className="w-tag">Snacks, comfort and wearables</span>
              </div>
              <ul className="w-shop-list">
                {data.items.filter((item) => item.price > 0 || (bag.get(item.id)?.quantity ?? 0) > 0).map((item) => {
                  const owned = bag.get(item.id);
                  const ownedCount = owned?.quantity ?? 0;
                  const oneOnly = item.kind !== 'snack';
                  const alreadyOwned = oneOnly && ownedCount > 0;
                  return (
                    <li key={item.id}>
                      <span className="w-shop-icon" aria-hidden="true">
                        {item.kind === 'snack' ? '🫐' : item.kind === 'comfort' ? '🛋️' : '🧣'}
                      </span>
                      <div className="w-shop-copy">
                        <strong>{item.name}</strong>
                        <small>{item.blurb}</small>
                        {ownedCount > 0 && <em>{item.kind === 'snack' ? `${ownedCount} in your bag` : 'Owned'}</em>}
                      </div>
                      {item.kind === 'cosmetic' && owned && !owned.equipped && (
                        <button className="w-button-ghost" disabled={busy === `equip-${item.id}`} onClick={() => void equip(item.id)}>
                          Wear it
                        </button>
                      )}
                      {item.kind === 'cosmetic' && owned?.equipped && <span className="w-owned">Equipped ✓</span>}
                      {item.price === 0 && (
                        <span className="w-owned">{ownedCount} from stories</span>
                      )}
                      {item.price > 0 && item.kind !== 'cosmetic' && !alreadyOwned && (
                        <button
                          className="w-button-soft"
                          disabled={busy === `buy-${item.id}` || balance < item.price}
                          onClick={() => void buy(item.id)}
                        >
                          {busy === `buy-${item.id}`
                            ? 'Buying…'
                            : balance >= item.price
                              ? `${item.price} pts`
                              : `Need ${item.price - balance}`}
                        </button>
                      )}
                      {alreadyOwned && item.kind !== 'cosmetic' && <span className="w-owned">Owned ✓</span>}
                    </li>
                  );
                })}
              </ul>
              <p className="w-shop-note">
                Story treats arrive free when you finish a story chapter. They are kept in your bag here.
                {ownedIds.size === 0 ? ' Adopt a pet to start caring for one.' : ''}
              </p>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
