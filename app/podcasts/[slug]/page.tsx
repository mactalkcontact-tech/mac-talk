import type { Metadata } from "next";
import PodcastExplorer from "@/components/PodcastExplorer";
export const metadata: Metadata = { title: "Podcast — Mac&Talk", description: "Explore a Mac&Talk podcast and its live audio sessions." };
export default async function PodcastDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <PodcastExplorer initialSlug={slug} />;
}
