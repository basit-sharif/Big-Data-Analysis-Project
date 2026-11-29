import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/auth";
import { PostForm } from "@/components/post-form";
import { Notice, PageHeader } from "@/components/ui";
import { getAccount, getPost, listImages } from "@/lib/data";
import { viewUrl } from "@/lib/storage";
import { thumbChoices } from "@/lib/thumbs";

export const metadata: Metadata = { title: "Edit post" };

export default async function EditPostPage({ params }: PageProps<"/posts/[id]/edit">) {
  const user = await currentUser();
  if (!user) redirect("/signin");
  const { id } = await params;
  const post = await getPost(user.email, id);
  if (!post) notFound();
  const [account, thumbs, images] = await Promise.all([
    getAccount(user.email),
    thumbChoices(user.email, post.product_id),
    post.product_id ? listImages(user.email, post.product_id) : [],
  ]);

  if (post.status === "pending" || post.status === "published" || post.status === "uploaded") {
    return (
      <>
        <PageHeader title="Edit post" />
        <Notice>{post.status === "pending" ? "This video is being uploaded right now, so it can't be changed." : post.status === "uploaded" ? "This video is already on YouTube, and YouTube will publish it at the scheduled time. To change the time or details, use YouTube Studio." : "This video is already on YouTube. Change it in YouTube Studio."}</Notice>
      </>
    );
  }

  // Which thumbnail option is selected now
  let thumbnail = "none";
  let uploadedThumbUrl: string | null = null;
  if (post.thumbnail_key) {
    const img = images.find((i) => i.storage_key === post.thumbnail_key);
    if (img) thumbnail = `image:${img.id}`;
    else if (post.thumbnail_key.includes("/thumbnails/")) {
      thumbnail = `upload:${post.thumbnail_key}`;
      uploadedThumbUrl = await viewUrl(post.thumbnail_key);
    }
  }

  return (
    <>
      <PageHeader eyebrow={post.video_name} title="Edit post">
        {post.status === "failed" ? "Fix what went wrong and save: the post is scheduled again with a fresh set of attempts." : "Change anything before it goes live."}
      </PageHeader>
      <div className="max-w-3xl">
        <PostForm
          postId={id}
          videoId={post.video_id}
          demo={account?.is_demo === 1}
          thumbs={thumbs}
          uploadedThumbUrl={uploadedThumbUrl}
          defaults={{
            title: post.title,
            description: post.description ?? "",
            tags: post.tags?.split(",").join(", ") ?? "",
            privacy: post.privacy,
            category_id: post.category_id,
            made_for_kids: post.made_for_kids === 1,
            thumbnail,
            scheduled_at: post.scheduled_at,
          }}
        />
      </div>
    </>
  );
}
