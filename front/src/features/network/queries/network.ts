import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  AddNcpAcgRulePayload,
  AddNcpTargetGroupServerPayload,
  CreateNcpAclPayload,
  CreateNcpAcgPayload,
  CreateNcpNatGatewayPayload,
  CreateNcpCertificatePayload,
  CreateNcpSubnetPayload,
  CreateNcpVpcPayload,
  NcpAcgRuleDirection,
} from "../types";
import {
  addNcpAcgRule,
  addNcpNatGatewayRoute,
  addNcpTargetGroupServers,
  createNcpAcl,
  createNcpAcg,
  createNcpNatGateway,
  createNcpSubnet,
  createNcpVpc,
  listNcpAcgRules,
  listNcpAcgs,
  listNcpSimpleAcgs,
  listNcpLoadBalancers,
  listNcpNacls,
  listNcpNatGateways,
  listNcpPublicIps,
  listNcpSubnets,
  listNcpTargetGroups,
  listNcpVpcs,
} from "../api/network";
import { createNcpCertificate } from "../api/management";
import { getScopedAccountId } from "./shared";

export function useNcpVpcList(regionCode: string, enabled = true, accountId?: string | null) {
  return useQuery({
    queryKey: ["network", "ncp", "vpcs", getScopedAccountId(accountId), regionCode],
    queryFn: () => listNcpVpcs(regionCode),
    enabled,
    staleTime: 45_000,
    refetchOnWindowFocus: false,
  });
}

export function useNcpAclList(regionCode: string, vpcNo: string, enabled = true, accountId?: string | null) {
  return useQuery({
    queryKey: ["network", "ncp", "acls", getScopedAccountId(accountId), regionCode, vpcNo],
    queryFn: () => listNcpNacls(regionCode, vpcNo),
    enabled,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });
}

export function useNcpSubnetList(regionCode: string, vpcNo: string, enabled = true, accountId?: string | null) {
  return useQuery({
    queryKey: ["network", "ncp", "subnets", getScopedAccountId(accountId), regionCode, vpcNo],
    queryFn: () => listNcpSubnets(regionCode, vpcNo),
    enabled,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });
}

export function useNcpNatGatewayList(regionCode: string, vpcName: string, enabled = true, accountId?: string | null) {
  return useQuery({
    queryKey: ["network", "ncp", "natgws", getScopedAccountId(accountId), regionCode, vpcName],
    queryFn: () => listNcpNatGateways(regionCode, vpcName),
    enabled: enabled && Boolean(vpcName),
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });
}

export function useNcpLoadBalancerList(regionCode: string, vpcNo: string, enabled = true, accountId?: string | null) {
  return useQuery({
    queryKey: ["network", "ncp", "load-balancers", getScopedAccountId(accountId), regionCode, vpcNo],
    queryFn: () => listNcpLoadBalancers(regionCode, vpcNo),
    enabled: enabled && Boolean(vpcNo),
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });
}

export function useNcpTargetGroupList(regionCode: string, vpcNo: string, enabled = true, accountId?: string | null) {
  return useQuery({
    queryKey: ["network", "ncp", "target-groups", getScopedAccountId(accountId), regionCode, vpcNo],
    queryFn: () => listNcpTargetGroups(regionCode, vpcNo),
    enabled: enabled && Boolean(vpcNo),
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });
}

export function useNcpPublicIpList(regionCode: string, vpcNo: string, enabled = true, accountId?: string | null) {
  return useQuery({
    queryKey: ["network", "ncp", "public-ips", getScopedAccountId(accountId), regionCode, vpcNo],
    queryFn: () => listNcpPublicIps(regionCode, vpcNo),
    enabled,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });
}

export function useNcpAcgList(regionCode: string, vpcNo: string, enabled = true, accountId?: string | null) {
  return useQuery({
    queryKey: ["network", "ncp", "acgs", getScopedAccountId(accountId), regionCode, vpcNo],
    queryFn: () => listNcpAcgs(regionCode, vpcNo),
    enabled,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    placeholderData: (previousData) => previousData,
  });
}

export function useNcpAcgSimpleList(regionCode: string, vpcNo: string, enabled = true, accountId?: string | null) {
  return useQuery({
    queryKey: ["network", "ncp", "acgs-simple", getScopedAccountId(accountId), regionCode, vpcNo],
    queryFn: () => listNcpSimpleAcgs(regionCode, vpcNo),
    enabled,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    placeholderData: (previousData) => previousData,
  });
}

export function useNcpAcgRuleList(
  regionCode: string,
  acgNo: string,
  ruleType: NcpAcgRuleDirection,
  enabled = true,
  accountId?: string | null,
) {
  return useQuery({
    queryKey: ["network", "ncp", "acg-rules", getScopedAccountId(accountId), regionCode, acgNo, ruleType],
    queryFn: () => listNcpAcgRules(regionCode, acgNo, ruleType),
    enabled: enabled && Boolean(acgNo),
    staleTime: 30_000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    placeholderData: (previousData) => previousData,
  });
}

export function useCreateNcpVpc() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateNcpVpcPayload) => createNcpVpc(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["network", "ncp", "vpcs"] });
    },
  });
}

export function useCreateNcpAcl() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateNcpAclPayload) => createNcpAcl(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["network", "ncp", "acls"] });
    },
  });
}

export function useCreateNcpCertificate() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateNcpCertificatePayload) => createNcpCertificate(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["network", "ncp", "certificate"] });
    },
  });
}

export function useCreateNcpSubnet() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateNcpSubnetPayload) => createNcpSubnet(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["network", "ncp", "subnets"] });
    },
  });
}

export function useCreateNcpNatGateway() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateNcpNatGatewayPayload) => createNcpNatGateway(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["network", "ncp", "natgws"] });
    },
  });
}

export function useCreateNcpAcg() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreateNcpAcgPayload) => createNcpAcg(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["network", "ncp", "acgs"] });
    },
  });
}

export function useAddNcpAcgInboundRule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: AddNcpAcgRulePayload | AddNcpAcgRulePayload[]) => addNcpAcgRule("INBND", payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["network", "ncp", "acg-rules"] });
    },
  });
}

export function useAddNcpAcgOutboundRule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: AddNcpAcgRulePayload | AddNcpAcgRulePayload[]) => addNcpAcgRule("OTBND", payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["network", "ncp", "acg-rules"] });
    },
  });
}

export function useAddNcpNatGatewayRoute() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: {
      vpcName: string;
      natGatewayInstanceNo: string;
      natGatewayName: string;
    }) => addNcpNatGatewayRoute(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["network", "ncp", "natgws"] });
    },
  });
}

export function useAddNcpTargetGroupServer() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: AddNcpTargetGroupServerPayload) => addNcpTargetGroupServers(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["network", "ncp", "target-groups"] });
    },
  });
}
