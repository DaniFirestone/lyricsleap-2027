
"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useForm } from "react-hook-form";
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Loader2 } from 'lucide-react';
import { submitFeedback } from '@/app/actions';
import { useToast } from '@/hooks/use-toast';

const formSchema = z.object({
    message: z.string().min(10, {
        message: "Please write at least 10 characters.",
    }).max(1000, {
        message: "Please keep it under 1,000 characters."
    }),
    name: z.string().optional(),
    email: z.string().email({ message: "Please enter a valid email address."}).optional().or(z.literal('')),
});

type FeedbackFormValues = z.infer<typeof formSchema>;

/** A "Report this song" link (/about?report=<slug>) starts the message for the visitor. */
function startingMessage(): string {
    const slug = new URLSearchParams(window.location.search).get('report');
    return slug && /^[a-z0-9-]{1,80}$/.test(slug) ? `Report about the song /s/${slug}: ` : "";
}

export function FeedbackForm() {
    const [isLoading, setIsLoading] = useState(false);
    const [isSubmitted, setIsSubmitted] = useState(false);
    const { toast } = useToast();

    const form = useForm<FeedbackFormValues>({
        resolver: zodResolver(formSchema),
        defaultValues: {
            message: "",
            name: "",
            email: "",
        },
    });

    // Filled in after load, so the form is already on the page when a #feedback link scrolls to it.
    useEffect(() => {
        const message = startingMessage();
        if (message && !form.getValues('message')) form.setValue('message', message);
    }, [form]);

    async function onSubmit(data: FeedbackFormValues) {
        setIsLoading(true);
        const result = await submitFeedback(data);
        setIsLoading(false);

        if (result.success) {
            setIsSubmitted(true);
            form.reset();
        } else {
            toast({
                title: "Your message wasn't sent",
                description: result.error || "An unknown error occurred. Please try again.",
                variant: "destructive"
            })
        }
    }
    
    const renderFormContent = () => {
        if (isSubmitted) {
            return (
                <div className="space-y-4" role="status">
                    <p>Thank you. Your message is saved, and I&apos;ll read it.</p>
                    <Button onClick={() => setIsSubmitted(false)} variant="outline">Send another</Button>
                </div>
            )
        }

        return (
             <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                    <FormField
                        control={form.control}
                        name="message"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Your message</FormLabel>
                                <FormControl>
                                    <Textarea
                                        placeholder="What happened, or what would you like to see?"
                                        className="resize-y min-h-[100px]"
                                        {...field}
                                    />
                                </FormControl>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                    <div className="grid sm:grid-cols-2 gap-4">
                        <FormField
                            control={form.control}
                            name="name"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Name (optional)</FormLabel>
                                    <FormControl>
                                        <Input autoComplete="name" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                         <FormField
                            control={form.control}
                            name="email"
                            render={({ field }) => (
                                <FormItem>
                                    <FormLabel>Email (optional)</FormLabel>
                                    <FormControl>
                                        <Input type="email" autoComplete="email" {...field} />
                                    </FormControl>
                                    <p className="text-xs text-muted-foreground">Only if you'd like a reply.</p>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                    </div>
                    <Button type="submit" disabled={isLoading} className="h-11 px-6">
                        {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Send feedback
                    </Button>
                </form>
            </Form>
        )
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle>
                    <h2>Send feedback</h2>
                </CardTitle>
                <CardDescription>
                    Bugs, ideas, or something you loved. I read every message. Want a song added?{' '}
                    <Link href="/suggest" className="text-primary underline-offset-4 hover:underline">Suggest a song</Link>
                </CardDescription>
            </CardHeader>
            <CardContent>
               {renderFormContent()}
            </CardContent>
        </Card>
    )
}

    