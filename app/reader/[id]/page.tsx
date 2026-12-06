import { ReaderClient } from "@/components/reader-client";

export default async function ReaderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ReaderClient articleId={id} />;
}
