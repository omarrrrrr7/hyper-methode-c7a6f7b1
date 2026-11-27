import { createFileRoute } from '@tanstack/react-router';
import { workspaceQuery } from '@/lib/workspace-query';
import { Workspace } from '@/components/platform/Workspace';
export const Route=createFileRoute('/_authenticated/dashboard')({
 loader:({context})=>context.queryClient.ensureQueryData(workspaceQuery),
 head:()=>({meta:[{title:'Dashboard — HYPER METHODE'},{name:'description',content:'Your private HYPER METHODE dashboard.'},{property:'og:title',content:'Dashboard — HYPER METHODE'},{property:'og:description',content:'Manage your videos and creator account.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary'}]}),
 component:()=> <Workspace view="overview"/>,
});
