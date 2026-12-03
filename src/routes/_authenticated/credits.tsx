import { createFileRoute } from '@tanstack/react-router';
import { workspaceQuery } from '@/lib/workspace-query';
import { Workspace } from '@/components/platform/Workspace';
import { z } from 'zod';
export const Route=createFileRoute('/_authenticated/credits')({
 validateSearch:(search)=>z.object({checkout:z.string().optional()}).parse(search),
 loader:({context})=>context.queryClient.ensureQueryData(workspaceQuery),
 head:()=>({meta:[{title:'Credit wallet — HYPER METHODE'},{name:'description',content:'Your private HYPER METHODE credit wallet.'},{property:'og:title',content:'Credit wallet — HYPER METHODE'},{property:'og:description',content:'Manage your videos and creator account.'},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary'}]}),
 component:CreditsPage,
});

function CreditsPage(){ const { checkout } = Route.useSearch(); return <Workspace view="credits" checkoutSuccess={checkout === 'success'}/>; }
