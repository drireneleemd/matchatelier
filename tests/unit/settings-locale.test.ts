import {beforeEach,expect,it,vi} from "vitest";
const mocks=vi.hoisted(()=>({revalidate:vi.fn(),upsert:vi.fn(),eq:vi.fn(),user:vi.fn(),client:vi.fn()}));
vi.mock("next/cache",()=>({revalidatePath:mocks.revalidate}));
vi.mock("next/navigation",()=>({redirect:vi.fn()}));
vi.mock("@/lib/supabase/server",()=>({createClient:mocks.client}));
vi.mock("@/lib/supabase/service",()=>({createServiceClient:vi.fn(()=>null)}));
import {updateSettings} from "@/app/auth/actions";
beforeEach(()=>{
 vi.clearAllMocks();
 mocks.user.mockResolvedValue({data:{user:{id:"owner"}}});
 mocks.eq.mockResolvedValue({error:null});
 mocks.upsert.mockReturnValue({eq:mocks.eq});
 mocks.client.mockResolvedValue({auth:{getUser:mocks.user},from:()=>({upsert:mocks.upsert})});
});
it.each(["en","zh-Hant"])("persists profile-owned %s and invalidates the shared layout",async locale=>{
 const data=new FormData();data.set("displayName","Tester");data.set("feedbackLanguage",locale);
 expect(await updateSettings({},data)).toEqual({saved:true});
 expect(mocks.upsert).toHaveBeenCalledWith({display_name:"Tester",feedback_language:locale});
 expect(mocks.eq).toHaveBeenCalledWith("id","owner");
 expect(mocks.revalidate).toHaveBeenCalledWith("/","layout");
});
it("rejects unsupported languages without persisting or invalidating",async()=>{
 const data=new FormData();data.set("displayName","Tester");data.set("feedbackLanguage","invalid");
 expect((await updateSettings({},data)).error).toBe("Choose a feedback language (English or 繁體中文).");
 expect(mocks.upsert).not.toHaveBeenCalled();
 expect(mocks.revalidate).not.toHaveBeenCalled();
});