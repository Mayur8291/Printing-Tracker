import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Shirt } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useSquadQuery } from '../../data/hooks';
import { useMediaGrants } from '../../components/Media';
import { referenceKey, safeMediaUrl } from '../../components/mediaModel';
import { getEnvironmentConfig } from '../../../runtimeEnv';
import { QueryState } from '../orders/CommerceUI';
import './ready-made-browser.css';

async function readOptions(loadPage) {
  const items = new Map();
  const cursors = new Set();
  let cursor = null;
  do {
    const page = await loadPage({ cursor, limit: 100 });
    for (const item of page.data) items.set(item.id, item);
    cursor = page.next_cursor;
    if (cursor && cursors.has(cursor)) throw new Error('Catalogue paging could not continue.');
    cursors.add(cursor);
  } while (cursor);
  return [...items.values()];
}

function useThumbnails(items, environment) {
  const reference = item => item.image ?? item.images?.[0];
  const grants = useMediaGrants(items.map(reference).filter(ref => ref?.status === 'ready'));
  const origin = getEnvironmentConfig(environment).url;
  const urls = new Map(grants.data?.filter(grant => grant.status === 'ready')
    .map(grant => [referenceKey(grant), safeMediaUrl(grant.url, origin)]));
  return item => urls.get(referenceKey(reference(item)));
}

function Thumbnail({ src }) {
  const [failed, setFailed] = useState('');
  return <span className="rm-thumb">{src && src !== failed
    ? <img src={src} loading="lazy" alt="" onError={() => setFailed(src)} />
    : <Shirt aria-hidden="true" />}</span>;
}

function Collection({ collection, category, customer, environment, onBrand, onProduct }) {
  const section = useRef(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setVisible(true);
        observer.disconnect();
      }
    }, { rootMargin: '300px' });
    observer.observe(section.current);
    return () => observer.disconnect();
  }, []);
  const products = useSquadQuery(['collection-preview', customer, category, collection.id], ({ sdk }) =>
    sdk.readyMade({ category_id: category, brand_id: collection.id }, customer || null, { limit: 8 }), { enabled: visible });
  const rows = products.data?.data ?? [];
  const thumbnail = useThumbnails(rows, environment);
  return <section ref={section} className="rm-collection" aria-label={collection.name}>
    <header><h3>{collection.name}</h3><Button variant="ghost" size="sm" aria-label={`View all ${collection.name} products`} onClick={() => onBrand(collection.id)}>View all</Button></header>
    {visible && <QueryState query={products} empty={!rows.length} title="No products in this collection" description="">
      <div className="rm-strip">{rows.map(row => <button type="button" key={row.id} className="rm-card" onClick={() => onProduct(row, collection.id)}>
        <Thumbnail src={thumbnail(row)} /><span>{row.name}</span>
      </button>)}</div>
    </QueryState>}
  </section>;
}

function Collections({ category, customer, ...props }) {
  const collections = useSquadQuery(['category-collections', customer, category], ({ sdk }) =>
    readOptions(page => sdk.categoryBrands(category, customer || null, page)));
  return <QueryState query={collections} empty={!collections.data?.length} title="No collections in this category" description="">
    {collections.data?.map(collection => <Collection key={collection.id} collection={collection} category={category} customer={customer} {...props} />)}
  </QueryState>;
}

export default function ReadyMadeBrowser({ category, customer, environment, showProducts, brand, onCategory, onBrand, onProduct, children }) {
  const categories = useSquadQuery(['ready-made-categories', customer], ({ sdk }) =>
    readOptions(page => sdk.catalogueOptions('categories', customer || null, page)));
  const rows = categories.data ?? [];
  const thumbnail = useThumbnails(rows, environment);
  const active = rows.find(row => row.id === category);
  const rail = useRef(null);
  useEffect(() => {
    const nav = rail.current;
    const button = nav?.querySelector('[aria-pressed="true"]');
    if (!button) return;
    const rect = button.getBoundingClientRect();
    const viewport = nav.getBoundingClientRect();
    if (rect.top < viewport.top || rect.bottom > viewport.bottom) {
      nav.scrollTop += rect.top - viewport.top - (nav.clientHeight - rect.height) / 2;
    }
  }, [active]);
  const choices = <QueryState query={categories} empty={!rows.length} title="No ready-made categories available" description="">
    <div className={category ? 'rm-rail-items' : 'rm-grid'}>{rows.map(row =>
      <button type="button" key={row.id} className="rm-card" aria-pressed={row.id === category} onClick={() => onCategory(row.id)}>
        <Thumbnail src={thumbnail(row)} /><span>{row.name}</span>
      </button>)}</div>
  </QueryState>;
  if (!category) return showProducts ? children : <section className="rm-browser"><h2>Shop by category</h2>{choices}</section>;
  return <div className="rm-browser">
    <Button variant="ghost" onClick={() => onCategory('')}><ArrowLeft />All categories</Button>
    <div className="rm-layout">
      <nav ref={rail} className="rm-rail" aria-label="Ready-made categories">{choices}</nav>
      <section className="rm-results"><header><h2>{active?.name || 'Ready-made products'}</h2>
        {brand && <Button variant="outline" size="sm" onClick={() => onBrand('')}>All collections</Button>}</header>
        {showProducts ? children : <Collections key={category} category={category} customer={customer} environment={environment} onBrand={onBrand} onProduct={onProduct} />}
      </section>
    </div>
  </div>;
}
