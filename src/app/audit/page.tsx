"use client";

import { useState, useEffect } from 'react';
import { LyricsLeapHeader } from '@/components/lyricsleap/Header';
import { collection, query, orderBy, limit, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { 
  Table, 
  TableBody, 
  TableCell, 
  TableHead, 
  TableHeader, 
  TableRow 
} from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogTrigger 
} from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  ShieldCheck, 
  Eye, 
  Clock, 
  Terminal, 
  Database, 
  Info, 
  Code2, 
  Target, 
  FileJson,
  Lock,
  Copy,
  Check,
  Server
} from 'lucide-react';
import { format } from 'date-fns';
import { useToast } from '@/hooks/use-toast';

interface AuditLog {
  id: string;
  flowName: string;
  input: any;
  output: any;
  timestamp: number;
  environment?: string;
  durationMs?: number;
  model?: string | null;
  costUsd?: number;
  error?: string;
}

const FLOW_REFERENCE = [
  {
    id: 'translateText',
    name: 'Line Translation',
    goal: 'Provide 1:1 mapping between original and target language while preserving lyrics formatting.',
    logic: 'Uses a direct Anthropic SDK tool call with the Zod schema passed as input_schema. Ensures exactly one translated line per input line.',
    input: 'Array of strings (lines), Source/Target Language.',
    output: 'Array of strings (translated lines).'
  },
  {
    id: 'culturalContext',
    name: 'Cultural Explanation',
    goal: 'Identify and explain slang, regionalisms, and idioms that standard dictionaries miss.',
    logic: 'Employs a "Linguist Persona" system prompt. Instructs AI to look for street-level meanings and provides 2-3 usage examples per term.',
    input: 'Text string, Artist/Genre (optional), Proficiency Level.',
    output: 'List of terms with detailed explanations and contextual examples.'
  },
  {
    id: 'vocabularyTriage',
    name: 'Vocabulary Extraction',
    goal: 'Identify high-value learning terms from a large body of text for user sorting.',
    logic: 'Analyzes frequency and conversational utility. Filters out basic functional words to focus on lexical items that expand vocabulary.',
    input: 'Full text body, Count target.',
    output: 'Deduplicated list of terms with translations and root words.'
  },
  {
    id: 'grammarPatterns',
    name: 'Grammar Detection',
    goal: 'Surface non-obvious grammatical structures like the subjunctive mood or reflexive patterns.',
    logic: 'Explicitly ignores basic subject-verb agreement. Looks for "learner traps" and provides a "Learner Tip" for each pattern.',
    input: 'Single line of text.',
    output: 'Max 3 patterns with name, explanation, and practical tip.'
  },
  {
    id: 'wordDeepDive',
    name: 'Semantic Deep Dive',
    goal: 'Provide exhaustive 360-degree analysis of a single specific word.',
    logic: 'Aggregates etymology, nuances, synonyms, and 5-8 varied usage examples across formal/informal registers.',
    input: 'Word, Context string.',
    output: 'Rich object containing etymology, nuances, common mistakes, and antonyms.'
  }
];

export default function AuditPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const { toast } = useToast();
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    const q = query(
      collection(db, 'ai_audit_logs'),
      orderBy('timestamp', 'desc'),
      limit(100)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const newLogs = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as AuditLog[];
      setLogs(newLogs);
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast({ title: "JSON Copied", description: "Payload copied to clipboard." });
    setTimeout(() => setCopiedId(null), 2000);
  };

  const getFlowBadgeColor = (flowName: string) => {
    switch (flowName) {
      case 'translateText': return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-100';
      case 'culturalContext': return 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-100';
      case 'grammarPatterns': return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-100';
      case 'vocabularyTriage': return 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-100';
      default: return 'bg-slate-100 text-slate-800 dark:bg-slate-900 dark:text-slate-100';
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-background">
      <LyricsLeapHeader />
      <main className="flex-grow container mx-auto p-4 sm:p-8 max-w-7xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-xl bg-primary/10 flex items-center justify-center">
              <ShieldCheck className="h-7 w-7 text-primary" />
            </div>
            <div>
              <h1 className="text-3xl font-bold font-headline">Compliance & AI Audit</h1>
              <p className="text-muted-foreground">Transparency dashboard for AI requests and system logic.</p>
            </div>
          </div>
          <div className="flex flex-col items-end gap-2">
            <div className="flex items-center gap-2 px-4 py-2 rounded-lg bg-muted/50 border border-border">
              <Database className="h-4 w-4 text-primary" />
              <span className="text-xs font-medium">Firestore Persistence: <span className="text-green-500 font-bold">ACTIVE</span></span>
            </div>
            <p className="text-[10px] text-muted-foreground italic">Logs reflect direct LLM calls (cache misses only)</p>
          </div>
        </div>

        <Tabs defaultValue="logs" className="space-y-6">
          <TabsList className="grid w-full max-w-md grid-cols-2">
            <TabsTrigger value="logs" className="gap-2">
              <Terminal className="h-4 w-4" /> Live Activity
            </TabsTrigger>
            <TabsTrigger value="reference" className="gap-2">
              <Info className="h-4 w-4" /> Flow Reference
            </TabsTrigger>
          </TabsList>

          <TabsContent value="logs" className="space-y-4">
            <Card className="border-muted shadow-sm overflow-hidden">
              <CardHeader className="bg-muted/30 pb-4 border-b">
                <div className="flex items-center justify-between">
                  <div className="space-y-1">
                    <CardTitle className="text-lg flex items-center gap-2">
                      Recent Activity Trail
                    </CardTitle>
                    <CardDescription>
                      The last 100 actual AI executions. Data is stored in the <code>ai_audit_logs</code> collection.
                    </CardDescription>
                  </div>
                  <Badge variant="outline" className="font-mono">
                    {logs.length} Operations
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                {isLoading ? (
                  <div className="p-12 text-center text-muted-foreground animate-pulse">
                    Connecting to Firestore secure streams...
                  </div>
                ) : logs.length === 0 ? (
                  <div className="p-12 text-center text-muted-foreground">
                    <Terminal className="h-8 w-8 mx-auto mb-3 opacity-20" />
                    No logs found. Start using the app to generate audit data.
                  </div>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent bg-muted/10">
                        <TableHead className="w-[180px]">Timestamp</TableHead>
                        <TableHead className="w-[150px]">Flow Type</TableHead>
                        <TableHead>Preview Content</TableHead>
                        <TableHead className="w-[160px]">Time · Cost</TableHead>
                        <TableHead className="w-[100px]">Env</TableHead>
                        <TableHead className="text-right">Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {logs.map((log) => (
                        <TableRow key={log.id} className="group transition-colors">
                          <TableCell className="font-mono text-[11px] text-muted-foreground">
                            <div className="flex items-center gap-1.5">
                              <Clock className="h-3 w-3" />
                              {format(log.timestamp, 'HH:mm:ss')} · {format(log.timestamp, 'MMM d')}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge variant="secondary" className={getFlowBadgeColor(log.flowName)}>
                              {log.flowName}
                            </Badge>
                          </TableCell>
                          <TableCell className="max-w-md">
                            <div className="truncate text-xs text-foreground/70">
                              {typeof log.input?.text === 'string' ? log.input.text : 
                               Array.isArray(log.input?.lines) ? log.input.lines[0] : 
                               log.input?.term || 'N/A'}
                            </div>
                          </TableCell>
                          <TableCell className="font-mono text-[11px] text-muted-foreground">
                            {log.error ? (
                              <span className="text-destructive" title={log.error}>failed</span>
                            ) : log.durationMs !== undefined ? (
                              <span title={log.model ?? undefined}>
                                {(log.durationMs / 1000).toFixed(1)}s · ${(log.costUsd ?? 0).toFixed(4)}
                              </span>
                            ) : (
                              '—'
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge variant="outline" className="text-[9px] uppercase tracking-tighter gap-1 px-1.5 border-border/40">
                              <Server className="h-2 w-2" />
                              {log.environment || 'unknown'}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <Dialog>
                              <DialogTrigger asChild>
                                <Button variant="ghost" size="sm" className="h-8 px-2 group-hover:bg-primary/10 group-hover:text-primary">
                                  <Eye className="h-4 w-4 mr-1.5" /> Inspect
                                </Button>
                              </DialogTrigger>
                              <DialogContent className="sm:max-w-5xl max-h-[90vh] flex flex-col">
                                <DialogHeader className="flex-row items-center justify-between space-y-0">
                                  <DialogTitle className="flex items-center gap-2">
                                    <FileJson className="h-5 w-5 text-primary" />
                                    Payload Inspection: {log.flowName}
                                  </DialogTitle>
                                </DialogHeader>
                                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-4 overflow-hidden flex-1">
                                  <div className="flex flex-col min-h-0">
                                    <div className="flex items-center justify-between mb-2 px-1">
                                      <h4 className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground flex items-center gap-2">
                                        Raw Input (Prompt Context)
                                        <Badge variant="outline" className="text-[9px] h-4">JSON</Badge>
                                      </h4>
                                      <Button 
                                        variant="ghost" 
                                        size="icon" 
                                        className="h-6 w-6" 
                                        onClick={() => handleCopy(JSON.stringify(log.input, null, 2), `${log.id}-in`)}
                                      >
                                        {copiedId === `${log.id}-in` ? <Check className="h-3 w-3 text-green-500" /> : <Copy className="h-3 w-3" />}
                                      </Button>
                                    </div>
                                    <ScrollArea className="flex-1 bg-slate-950 text-slate-300 rounded-lg border p-4 font-mono text-[11px] shadow-inner">
                                      <pre>{JSON.stringify(log.input, null, 2)}</pre>
                                    </ScrollArea>
                                  </div>
                                  <div className="flex flex-col min-h-0">
                                    <div className="flex items-center justify-between mb-2 px-1">
                                      <h4 className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground flex items-center gap-2">
                                        Raw Output (LLM Response)
                                        <Badge variant="outline" className="text-[9px] h-4">JSON</Badge>
                                      </h4>
                                      <Button 
                                        variant="ghost" 
                                        size="icon" 
                                        className="h-6 w-6" 
                                        onClick={() => handleCopy(JSON.stringify(log.output, null, 2), `${log.id}-out`)}
                                      >
                                        {copiedId === `${log.id}-out` ? <Check className="h-3 w-3 text-green-500" /> : <Copy className="h-3 w-3" />}
                                      </Button>
                                    </div>
                                    <ScrollArea className="flex-1 bg-slate-900 text-slate-300 rounded-lg border p-4 font-mono text-[11px] shadow-inner">
                                      <pre>{JSON.stringify(log.output, null, 2)}</pre>
                                    </ScrollArea>
                                  </div>
                                </div>
                              </DialogContent>
                            </Dialog>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="reference">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {FLOW_REFERENCE.map((flow) => (
                <Card key={flow.id} className="border-muted shadow-sm hover:border-primary/30 transition-colors">
                  <CardHeader className="pb-3 border-b border-border/40 mb-4 bg-muted/10">
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-xl flex items-center gap-2">
                        <Code2 className="h-5 w-5 text-primary" />
                        {flow.name}
                      </CardTitle>
                      <Badge variant="secondary" className="font-mono text-[10px]">{flow.id}</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-primary">
                        <Target className="h-4 w-4" />
                        <h4 className="text-xs font-bold uppercase tracking-wider">Primary Goal</h4>
                      </div>
                      <p className="text-sm text-foreground/80 leading-relaxed">{flow.goal}</p>
                    </div>
                    
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-primary">
                        <Terminal className="h-4 w-4" />
                        <h4 className="text-xs font-bold uppercase tracking-wider">Prompt Strategy</h4>
                      </div>
                      <p className="text-sm text-muted-foreground leading-relaxed italic">{flow.logic}</p>
                    </div>

                    <div className="grid grid-cols-2 gap-4 pt-2 border-t border-border/40">
                      <div>
                        <h5 className="text-[10px] font-bold text-muted-foreground uppercase mb-1">Input Schema</h5>
                        <p className="text-[11px] text-foreground/70">{flow.input}</p>
                      </div>
                      <div>
                        <h5 className="text-[10px] font-bold text-muted-foreground uppercase mb-1">Output Schema</h5>
                        <p className="text-[11px] text-foreground/70">{flow.output}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </main>

      <footer className="p-8 border-t bg-muted/20">
        <div className="container mx-auto flex flex-col md:flex-row justify-between items-start gap-8">
          <div className="space-y-3 max-w-md">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <Lock className="h-4 w-4 text-primary" />
              Privacy & Persistence Policy
            </h3>
            <p className="text-xs text-muted-foreground leading-relaxed">
              Audit logs are stored persistently in Google Cloud Firestore within the <code>ai_audit_logs</code> collection. Logs include the raw text content submitted for analysis to verify AI safety and hallucination checks. No personally identifiable information (PII) like User IDs or Email Addresses are stored within the audit collection to maintain user anonymity.
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-muted-foreground">LyricsLeap Enterprise Tooling</p>
            <p className="text-[10px] text-muted-foreground/60 mt-1">Audit Trail Version 1.3.0</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
