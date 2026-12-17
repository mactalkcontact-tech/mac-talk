import type { Metadata } from "next";
import PodcastExplorer from "@/components/PodcastExplorer";
export const metadata: Metadata = { title: "All Podcasts — Mac&Talk", description: "Discover Mac&Talk live audio podcasts and student conversations." };
export default function PodcastsPage() { return <PodcastExplorer />; }
