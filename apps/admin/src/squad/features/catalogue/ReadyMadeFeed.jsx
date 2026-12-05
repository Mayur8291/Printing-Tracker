import {useEffect, useRef} from 'react';
import {useInfiniteQuery} from '@tanstack/react-query';
import {useSquad} from '../../data/hooks';

export function useReadyFeed(key, load, enabled = true) {
  const {scope,sdk,onAuthorizationError} = useSquad();
  const query = useInfiniteQuery({
    queryKey:['squad',scope,'ready-feed',...key], initialPageParam:null, enabled,
    queryFn:async ({pageParam,signal}) => {
      try { return await load(sdk.withSignal?.(signal) ?? sdk,{cursor:pageParam,limit:24}); }
      catch (error) {
        if (!signal.aborted && ['session','forbidden'].includes(error.kind)) onAuthorizationError?.(error);
        throw error;
      }
    },
    getNextPageParam:(last,pages,param,params) => last.next_cursor && !params.includes(last.next_cursor) ? last.next_cursor : undefined,
    retry:false, staleTime:30000
  });
  const rows = [...new Map(query.data?.pages.flatMap(page => page.data.map(row => [row.id,row]))).values()];
  return {...query, rows};
}

export function FeedEnd({feed,root}) {
  const node = useRef(null);
  useEffect(() => {
    if (!node.current || !feed.hasNextPage || feed.isFetching || feed.error) return;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        observer.disconnect();
        void feed.fetchNextPage({cancelRefetch:false});
      }
    }, {root:root?.current || null, rootMargin:'180px'});
    observer.observe(node.current);
    return () => observer.disconnect();
  }, [feed.hasNextPage,feed.isFetching,feed.error,feed.fetchNextPage,feed.data?.pages.length,root]);
  if (feed.error) return <button type="button" onClick={() => feed.isFetchNextPageError ? feed.fetchNextPage() : feed.refetch()}>Retry loading products</button>;
  if (!feed.hasNextPage && !feed.isFetchingNextPage) return null;
  return <span className="rm-feed-end" ref={node} role="status">{feed.isFetchingNextPage ? 'Loading…' : ''}</span>;
}
