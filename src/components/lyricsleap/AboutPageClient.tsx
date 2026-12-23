
"use client";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Sparkles, Zap, HelpCircle, User } from "lucide-react";
import { RELEASES } from '@/data/release-notes';
import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import dynamic from 'next/dynamic';
import { Skeleton } from '@/components/ui/skeleton';

const FeedbackForm = dynamic(() => import('@/components/lyricsleap/FeedbackForm').then(mod => mod.FeedbackForm), {
  loading: () => <Skeleton className="h-48 w-full" />,
  ssr: false
});

export function AboutPageClient() {
  const [showAllReleases, setShowAllReleases] = useState(false);
  const [year, setYear] = useState<number | null>(null);
  const [isClient, setIsClient] = useState(false);

  useEffect(() => {
    setYear(new Date().getFullYear());
    setIsClient(true);
  }, []);

  const latestRelease = RELEASES[0];
  const releasesToShow = showAllReleases ? RELEASES : RELEASES.slice(0, 2);

  return (
    <div className="flex flex-col min-h-screen bg-background">
      <main className="flex-grow container mx-auto p-4 sm:p-6 max-w-4xl">
        <div className="text-center mb-12">
          <h1 className="text-4xl font-headline font-bold text-primary mb-2">About LyricsLeap</h1>
          {latestRelease && (
            <div className="text-muted-foreground">
              Version <Badge variant="secondary">{latestRelease.version}</Badge>
            </div>
          )}
        </div>

        <div className="space-y-8">
          <Card>
            <CardHeader>
              <CardTitle className="font-headline text-2xl flex items-center gap-2"><User className="h-6 w-6 text-primary"/>Hi there! 👋 I'm Dani F.</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-foreground/90">
              <p>
                I built LyricsLeap because I wanted a better way to understand the cultural nuances and slang in Spanish songs. I love how music can teach you so much more than just vocabulary.
              </p>
              <p>
                I started building this site in May 2025 after Google released a new version of their vibe-coding tool, Firebase Studio, with Gemini integration. It's been a fun and challenging journey of learning how to best work with these powerful AI tools. It sometimes required a different AI (Claude) to untangle some of the more complex functions and AI calls.
              </p>
              <p>
                I've spent easily 60 hours on this project, with a significant portion of that time dedicated to making sure the AI provides a charming and helpful experience—a "charming little lyric sidekick"—rather than just overly complex AI slop.
              </p>
              <p className="text-sm italic text-muted-foreground">
                Written with help of AI, rewrite will be coming
              </p>
            </CardContent>
          </Card>

          <Card className="border-primary/20 bg-primary/5">
            <CardHeader>
              <CardTitle className="font-headline text-2xl flex items-center gap-2">
                <HelpCircle className="h-6 w-6 text-primary" />
                How to Help
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-foreground/90">
              <p>
                This is a passion project. The best way to help is to share what you love and what you want to see next.
              </p>
              <ul className="list-disc list-inside space-y-2 text-sm">
                <li>Share it with fellow language learners.</li>
                <li>Submit bug reports or feature ideas through the feedback form.</li>
                <li><strong>Leave praise!</strong> Positive feedback helps demonstrate community value and keeps the project alive.</li>
              </ul>
            </CardContent>
          </Card>
          
          <div id="feedback" className="scroll-mt-4">{isClient && <FeedbackForm />}</div>

          <Card>
            <CardHeader>
              <CardTitle className="font-headline text-2xl flex items-center gap-2">
                <Sparkles className="h-6 w-6 text-primary" />
                Release Notes
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <Accordion type="multiple" className="w-full">
                {releasesToShow.map((release, index) => (
                  <AccordionItem value={`v${release.version}`} key={release.version}>
                    <AccordionTrigger>
                      <div className="flex items-center justify-between w-full">
                        <div>
                          <h3 className="text-xl font-semibold flex items-center gap-2">
                            <span>v{release.version}</span>
                            {index === 0 && <Badge>Latest</Badge>}
                          </h3>
                          <p className="text-sm text-muted-foreground text-left">{release.date}</p>
                        </div>
                      </div>
                    </AccordionTrigger>
                    <AccordionContent>
                      <div className="space-y-4 pl-2">
                        {release.features && release.features.length > 0 && (
                          <div>
                            <h4 className="font-semibold text-sm text-primary mb-2 flex items-center gap-2">
                              <Zap className="h-4 w-4" />
                              New Features
                            </h4>
                            <ul className="list-disc list-inside space-y-1 text-sm text-foreground/80">
                              {release.features.map((feature, i) => (
                                <li key={i}>{feature}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                        {release.improvements && release.improvements.length > 0 && (
                          <div>
                            <h4 className="font-semibold text-sm text-accent mb-2 flex items-center gap-2">
                              <Sparkles className="h-4 w-4" />
                              Improvements
                            </h4>
                            <ul className="list-disc list-inside space-y-1 text-sm text-foreground/80">
                              {release.improvements.map((improvement, i) => (
                                <li key={i}>{improvement}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                        {release.bugFixes && release.bugFixes.length > 0 && (
                          <div>
                            <h4 className="font-semibold text-sm text-muted-foreground mb-2">
                              Bug Fixes
                            </h4>
                            <ul className="list-disc list-inside space-y-1 text-sm text-foreground/80">
                              {release.bugFixes.map((fix, i) => (
                                <li key={i}>{fix}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
              {!showAllReleases && RELEASES.length > 2 && (
                <div className="text-center pt-4">
                  <Button variant="link" onClick={() => setShowAllReleases(true)}>
                    Show Previous Releases
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>

      <footer className="text-center p-4 border-t text-sm text-muted-foreground">
        <div className="flex flex-col sm:flex-row items-center justify-center gap-2 sm:gap-4">
            <p>LyricsLeap &copy; {year} by Dani F.</p>
        </div>
      </footer>
    </div>
  );
}
