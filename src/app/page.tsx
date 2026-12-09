import { SiteHeader } from "@/components/SiteHeader";
import { Footer } from "@/components/Footer";
import { DataUseNote, Hero, HowItWorks, WhatWeCheck } from "@/components/landing";
import { currentProviderName } from "@/lib/ai-provider";

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1">
        <Hero />
        <HowItWorks />
        <WhatWeCheck />
        <DataUseNote providerName={currentProviderName()} />
      </main>
      <Footer />
    </>
  );
}
