import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest } from "@/lib/queryClient";
import { Mail } from "lucide-react";

const emailSchema = z.object({
  recipients: z.string().min(1, "Recipients are required"),
  subject: z.string().min(1, "Subject is required"),
  message: z.string().optional(),
  includeHigh: z.boolean().default(true),
  includeMedium: z.boolean().default(false),
  includeLow: z.boolean().default(false),
});

interface EmailModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function EmailModal({ isOpen, onClose }: EmailModalProps) {
  const { toast } = useToast();
  const today = new Date().toISOString().split('T')[0];

  const form = useForm<z.infer<typeof emailSchema>>({
    resolver: zodResolver(emailSchema),
    defaultValues: {
      recipients: "",
      subject: `Critical Items Report - ${new Date().toLocaleDateString()}`,
      message: "",
      includeHigh: true,
      includeMedium: false,
      includeLow: false,
    },
  });

  const { data: items = [] } = useQuery<any[]>({
    queryKey: ['/api/critical-items', { date: today }],
    retry: false,
  });

  const sendEmailMutation = useMutation({
    mutationFn: async (data: z.infer<typeof emailSchema>) => {
      const includeLevels: string[] = [];
      if (data.includeHigh) includeLevels.push('high');
      if (data.includeMedium) includeLevels.push('medium');
      if (data.includeLow) includeLevels.push('low');

      const filteredItems = items.filter((item: any) => 
        includeLevels.includes(item.criticalityLevel)
      );

      const itemIds = filteredItems.map((item: any) => item.id);

      await apiRequest('POST', '/api/email/send', {
        recipients: data.recipients,
        subject: data.subject,
        message: data.message,
        itemIds,
      });
    },
    onSuccess: () => {
      toast({
        title: "Success",
        description: "Email sent successfully",
      });
      onClose();
      form.reset();
    },
    onError: (error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "Error",
        description: "Failed to send email",
        variant: "destructive",
      });
    },
  });

  const onSubmit = (data: z.infer<typeof emailSchema>) => {
    sendEmailMutation.mutate(data);
  };

  const getItemCountByLevel = (level: string) => {
    return items.filter((item: any) => item.criticalityLevel === level).length;
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle className="flex items-center">
            <Mail className="mr-2 h-5 w-5" />
            Email Critical Items
          </DialogTitle>
          <DialogDescription>
            Send critical items summary to selected team members via email.
          </DialogDescription>
        </DialogHeader>
        
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <FormField
              control={form.control}
              name="recipients"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Recipients</FormLabel>
                  <FormControl>
                    <Input 
                      placeholder="Enter email addresses separated by commas"
                      {...field} 
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            <FormField
              control={form.control}
              name="subject"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Subject</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            <FormField
              control={form.control}
              name="message"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Message (Optional)</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="Additional message to include with the critical items"
                      rows={4}
                      {...field} 
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            
            <Card>
              <CardContent className="pt-4">
                <h4 className="text-sm font-medium text-gray-700 mb-3">Items to Include:</h4>
                <div className="space-y-3">
                  <FormField
                    control={form.control}
                    name="includeHigh"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center space-x-3 space-y-0">
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                        <FormLabel className="text-sm text-gray-700 cursor-pointer">
                          High Priority Items ({getItemCountByLevel('high')})
                        </FormLabel>
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="includeMedium"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center space-x-3 space-y-0">
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                        <FormLabel className="text-sm text-gray-700 cursor-pointer">
                          Medium Priority Items ({getItemCountByLevel('medium')})
                        </FormLabel>
                      </FormItem>
                    )}
                  />
                  
                  <FormField
                    control={form.control}
                    name="includeLow"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center space-x-3 space-y-0">
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                          />
                        </FormControl>
                        <FormLabel className="text-sm text-gray-700 cursor-pointer">
                          Low Priority Items ({getItemCountByLevel('low')})
                        </FormLabel>
                      </FormItem>
                    )}
                  />
                </div>
              </CardContent>
            </Card>
            
            <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200">
              <Button type="button" variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button 
                type="submit" 
                disabled={sendEmailMutation.isPending}
                className="bg-blue-600 hover:bg-blue-700"
              >
                {sendEmailMutation.isPending ? "Sending..." : "Send Email"}
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
