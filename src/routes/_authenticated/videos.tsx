import { createFileRoute } from '@tanstack/react-router';
import { workspaceQuery } from '@/lib/workspace-query';
import { Workspace } from '@/components/platform/Workspace';
export const Route=createFileRoute('/_authenticated/videos')({
 loader:({context})=>context.queryClient.ensureQueryData(workspaceQuery),
 head:()=>({meta:[{title:'My videos — HYPER METHODE'},{name:'description',content:'Your private HYPER METHODE my videos.'},{property:'og:title',content:'My videos — HYPER METHODE'},{property:'og:description',content:'Manage your videos and creator account.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary'}]}),
 component:()=> <Workspace view="videos"/>,
});
