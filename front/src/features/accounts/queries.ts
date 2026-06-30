import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { CreateNcpServerPayload } from "./types";
import { createNcpServer, listNcpAcl, listNcpServerInstances, listNcpSubnets, listNcpVpcs } from "./api";

export function useNcpVpcList(regionCode: string, enabled = true) {
  return useQuery({
    queryKey: ["accounts", "resources", "ncp", "vpcs", regionCode],
    queryFn: () => listNcpVpcs(regionCode),
    enabled,
    staleTime: 60_000,
  });
}

export function useNcpSubnetList(regionCode: string, vpcNo: string, enabled = true) {
  return useQuery({
    queryKey: ["accounts", "resources", "ncp", "subnets", regionCode, vpcNo],
    queryFn: () => listNcpSubnets(regionCode, vpcNo),
    enabled,
    staleTime: 60_000,
  });
}

export function useNcpAclList(regionCode: string, vpcNo: string, enabled = true) {
  return useQuery({
    queryKey: ["accounts", "resources", "ncp", "acls", regionCode, vpcNo],
    queryFn: () => listNcpAcl(regionCode, vpcNo),
    enabled,
    staleTime: 60_000,
  });
}

export function useNcpServerList(regionCode: string, vpcNo: string, enabled = true) {
  return useQuery({
    queryKey: ["accounts", "resources", "ncp", "instances", regionCode, vpcNo],
    queryFn: () => listNcpServerInstances(regionCode, vpcNo),
    enabled,
    staleTime: 15_000,
  });
}

export function useCreateNcpServer() {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: createNcpServer,
    onSuccess: (_data, variables: CreateNcpServerPayload) => {
      qc.invalidateQueries({
        queryKey: ["accounts", "resources", "ncp", "instances", variables.regionCode],
      });
    },
  });
}
