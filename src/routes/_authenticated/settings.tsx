import { createFileRoute } from '@tanstack/react-router';
import { workspaceQuery } from '@/lib/workspace-query';
import { Workspace } from '@/components/platform/Workspace';
export const Route=createFileRoute('/_authenticated/settings')({
 loader:({context})=>context.queryClient.ensureQueryData(workspaceQuery),
 head:()=>({meta:[{title:'Account settings — HYPER METHODE'},{name:'description',content:'Your private HYPER METHODE account settings.'},{property:'og:title',content:'Account settings — HYPER METHODE'},{property:'og:description',content:'Manage your videos and creator account.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary'}]}),
 component:()=> <Workspace view="settings"/>,
});
