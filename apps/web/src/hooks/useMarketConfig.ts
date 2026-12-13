import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '../lib/queryKeys';
import { marketService } from '../services/market.service';

export function useMarketConfig() {
  return useQuery({
    queryKey: queryKeys.market,
    queryFn: marketService.getConfig,
    staleTime: 10 * 60 * 1000,
    retry: 1,
  });
}
