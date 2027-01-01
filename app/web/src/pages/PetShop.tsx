import { useCallback, useEffect, useState } from 'react';
import { api, errorMessage } from '../api';
import { Alert, Button, Card, Field, Loading } from '../ui';

interface Pet {
  id: string;
  name: string;
  kind: string;
  emoji: string;
  price: number;
  blurb: string;
  owned: number;
}

interface Owned {
  id: string;
  petId: string;
  name: string;
  emoji: string;
  nickname: string | null;
}

interface Shop {
  coins: number;
  pets: Pet[];
  owned: Owned[];
}

/** Pet shop: coins earned by practising are spent on a study companion. */
export function PetShop(): JSX.Element {
  const [shop, setShop] = useState<Shop | null>(null);
  const [nickname, setNickname] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async (): Promise<void> => {
    try {
      setShop(await api<Shop>('/api/pets'));
    } catch (error) {
      setProblem(errorMessage(error));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const buy = async (pet: Pet): Promise<void> => {
    setProblem(null);
    setNotice(null);
    try {
      const next = await api<Shop>('/api/pets/buy', {
        method: 'POST',
        body: { petId: pet.id, nickname },
      });
      setShop(next);
      setNickname('');
      setNotice(`${pet.name} joined you. Say hello!`);
    } catch (error) {
      setProblem(errorMessage(error));
    }
  };

  if (!shop) return <Loading what="the pet shop" />;

  return (
    <>
      <h1>Pet shop</h1>
      <Card subtitle="Every correct answer earns two coins. Calm breaks and stories earn some too.">
        <div className="row">
          <strong className="total">{shop.coins} coins</strong>
          <span className="muted">in your purse</span>
        </div>
        <Field label="Name for your new pet (optional)" value={nickname} onChange={setNickname} />
      </Card>

      {problem ? <Alert tone="bad">{problem}</Alert> : null}
      {notice ? <Alert tone="good">{notice}</Alert> : null}

      <Card title="Pets to adopt">
        <ul className="list">
          {shop.pets.map((pet) => (
            <li key={pet.id}>
              <div className="row">
                <span className="pet-emoji" aria-hidden="true">
                  {pet.emoji}
                </span>
                <strong>{pet.name}</strong>
                <span className="pill">{pet.price} coins</span>
                {pet.owned > 0 ? <span className="muted">you have {pet.owned}</span> : null}
                <Button
                  tone="quiet"
                  disabled={shop.coins < pet.price}
                  onClick={() => void buy(pet)}
                >
                  {shop.coins < pet.price ? 'Save up' : 'Adopt'}
                </Button>
              </div>
              <p className="muted">{pet.blurb}</p>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Your pets" subtitle="They sit with you while you practise.">
        {shop.owned.length === 0 ? (
          <p className="muted">No pets yet. Answer a few questions to earn your first coins.</p>
        ) : (
          <ul className="list">
            {shop.owned.map((pet) => (
              <li key={pet.id}>
                <div className="row">
                  <span className="pet-emoji" aria-hidden="true">
                    {pet.emoji}
                  </span>
                  <strong>{pet.nickname ?? pet.name}</strong>
                  <span className="muted">{pet.name}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
