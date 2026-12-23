
"use client";

import { useState } from 'react';
import { useForm } from "react-hook-form";
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Loader2, PartyPopper, CheckCircle2 } from 'lucide-react';
import { submitFeedback } from '@/app/actions';
import { useToast } from '@/hooks/use-toast';

const formSchema = z.object({
    message: z.string().min(10, {
        message: "Feedback must be at least 10 characters.",
    }).max(1000, {
        message: "Feedback must not be longer than 1000 characters."
    }),
    name: z.string().optional(),
    email: z.string().email({ message: "Please enter a valid email address."}).optional().or(z.literal('')),
});

type FeedbackFormValues = z.infer<typeof formSchema>;

/** A "Report this song" link (/about?report=<slug>) starts the message for the visitor. */
function startingMessage(): string {
    const slug = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('report');
    return slug && /^[a-z0-9-]{1,80}$/.test(slug) ? `Report about the song /s/${slug}: ` : "";
}

export function FeedbackForm() {
    const [isLoading, setIsLoading] = useState(false);
    const [isSubmitted, setIsSubmitted] = useState(false);
    const { toast } = useToast();

    const form = useForm<FeedbackFormValues>({
        resolver: zodResolver(formSchema),
        defaultValues: {
            message: startingMessage(),
            name: "",
            email: "",
        },
    });

    async function onSubmit(data: FeedbackFormValues) {
        setIsLoading(true);
        const result = await submitFeedback(data);
        setIsLoading(false);

        if (result.success) {
            setIsSubmitted(true);
            form.reset();
        } else {
            toast({
                title: "Submission Error",
                description: result.error || "An unknown error occurred. Please try again.",
                variant: "destructive"
            })
        }
    }
    
    const renderFormContent = () => {
        if (isSubmitted) {
            return (
                <div className="text-center p-4 bg-green-500/10 rounded-lg border border-green-500/20">
                     <PartyPopper className="h-12 w-12 text-green-500 mx-auto mb-3" />
                    <h3 className="text-lg font-semibold text-green-400">Thank you for your feedback!</h3>
                    <p className="text-sm text-muted-foreground mt-1">
                        Your thoughts have been saved. This helps demonstrate community value!
                    </p>
                     <Button onClick={() => setIsSubmitted(false)} variant="outline" className="mt-4">
                        Submit More Feedback
                    </Button>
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
                                <FormLabel>Your Message</FormLabel>
                                <FormControl>
                                    <Textarea
                                        placeholder="Tell me what you love, or how I can improve LyricsLeap..."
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
                                    <FormLabel>Name (Optional)</FormLabel>
                                    <FormControl>
                                        <Input placeholder="Your name" {...field} />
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
                                    <FormLabel>Email (Optional)</FormLabel>
                                    <FormControl>
                                        <Input placeholder="your.email@example.com" {...field} />
                                    </FormControl>
                                    <FormMessage />
                                </FormItem>
                            )}
                        />
                    </div>
                    <Button type="submit" disabled={isLoading} className="w-full">
                        {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                        Submit Feedback
                    </Button>
                </form>
            </Form>
        )
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle className="font-headline text-2xl flex items-center gap-2">
                    <CheckCircle2 className="h-6 w-6 text-primary" />
                    Praise & Suggestions
                </CardTitle>
                 <CardDescription>
                   Share what you love or ideas for the future. Positive feedback is especially helpful in demonstrating the community value of this project!
                </CardDescription>
            </CardHeader>
            <CardContent>
               {renderFormContent()}
            </CardContent>
        </Card>
    )
}

    