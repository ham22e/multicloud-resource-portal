import { useState } from "react";
import type { SortState } from "../../../shared/components/table/DataTable";
import type { PageSizeOption, SearchScope } from "../../account-resources/accountResourcesTypes";
import type { AnyResourceRow } from "../../account-resources/accountResourcesTypes";
import { sanitizeSearchScope } from "../../account-resources/accountResourcesUtils";

type Params = {
  savedQuery?: string;
  savedSearchScope?: string;
};

export default function useNcpListViewState({ savedQuery, savedSearchScope }: Params) {
  const [q, setQ] = useState(savedQuery ?? "");
  const [searchScope, setSearchScope] = useState<SearchScope>(sanitizeSearchScope(savedSearchScope));
  const [sort, setSort] = useState<SortState<AnyResourceRow> | null>(null);
  const [pageSize, setPageSize] = useState<PageSizeOption>(10);
  const [currentPage, setCurrentPage] = useState(1);

  return {
    q,
    setQ,
    searchScope,
    setSearchScope,
    sort,
    setSort,
    pageSize,
    setPageSize,
    currentPage,
    setCurrentPage,
  };
}
