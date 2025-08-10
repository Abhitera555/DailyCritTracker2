import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogDescription } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { insertEmailRecipientSchema } from "@shared/schema";
import { z } from "zod";
import { Mail, Trash2, Users, UserPlus } from "lucide-react";

export default function EmailRecipientsManager() {
  const [isAddOpen, setIsAddOpen] = useState(false);
  const { toast } = useToast();

  // Form with validation
  const form = useForm<z.infer<typeof insertEmailRecipientSchema>>({
    resolver: zodResolver(insertEmailRecipientSchema),
    defaultValues: { name: "", email: "", isActive: true }
  });

  // Fetch email recipients
  const { data: recipients = [], isLoading } = useQuery<any[]>({
    queryKey: ['/api/email-recipients'],
  });

  // Add recipient mutation
  const addRecipientMutation = useMutation({
    mutationFn: async (recipient: { name: string; email: string; isActive: boolean }) => {
      return await apiRequest('POST', '/api/email-recipients', recipient);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/email-recipients'] });
      form.reset();
      setIsAddOpen(false);
      toast({
        title: "Success",
        description: "Email recipient added successfully.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to add email recipient.",
        variant: "destructive",
      });
    },
  });

  // Toggle status mutation
  const toggleStatusMutation = useMutation({
    mutationFn: async ({ id, isActive }: { id: number; isActive: boolean }) => {
      return await apiRequest('PUT', `/api/email-recipients/${id}`, { isActive });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/email-recipients'] });
      toast({
        title: "Success",
        description: "Recipient status updated successfully.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update recipient status.",
        variant: "destructive",
      });
    },
  });

  // Delete recipient mutation
  const deleteRecipientMutation = useMutation({
    mutationFn: async (id: number) => {
      return await apiRequest('DELETE', `/api/email-recipients/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/email-recipients'] });
      toast({
        title: "Success",
        description: "Email recipient deleted successfully.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete email recipient.",
        variant: "destructive",
      });
    },
  });

  // Form submit handler
  const handleCreateRecipient = (data: z.infer<typeof insertEmailRecipientSchema>) => {
    addRecipientMutation.mutate(data);
  };

  const activeCount = recipients.filter((r: any) => r.isActive).length;

  return (
    <Card className="border-0 shadow-lg bg-white/60 backdrop-blur-sm rounded-2xl">
      <CardHeader className="border-b border-slate-200/60">
        <div className="flex items-center justify-between">
          <CardTitle className="text-xl font-bold text-slate-800 flex items-center">
            <Mail className="mr-2 h-5 w-5 text-blue-600" />
            Email Recipients Management
            <Badge variant="secondary" className="ml-3">
              {activeCount} Active
            </Badge>
          </CardTitle>
          <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
            <DialogTrigger asChild>
              <Button className="bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700">
                <UserPlus className="h-4 w-4 mr-2" />
                Add Recipient
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add Email Recipient</DialogTitle>
                <DialogDescription>
                  Add a new email recipient to receive meeting summary notifications.
                </DialogDescription>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(handleCreateRecipient)} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Name</FormLabel>
                        <FormControl>
                          <Input placeholder="Enter recipient name" {...field} />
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
                        <FormLabel>Email</FormLabel>
                        <FormControl>
                          <Input type="email" placeholder="Enter email address" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="flex justify-end space-x-2 pt-4">
                    <Button type="button" variant="outline" onClick={() => setIsAddOpen(false)}>
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      disabled={addRecipientMutation.isPending}
                      className="bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700"
                    >
                      {addRecipientMutation.isPending ? "Adding..." : "Add Recipient"}
                    </Button>
                  </div>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>

      <CardContent className="p-6">
        {isLoading ? (
          <div className="text-center py-8 text-gray-500">Loading recipients...</div>
        ) : !recipients || recipients.length === 0 ? (
          <div className="text-center py-12">
            <Users className="h-16 w-16 mx-auto text-gray-400 mb-4" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">No Recipients Configured</h3>
            <p className="text-gray-600 mb-4">
              Add email recipients to receive meeting summary notifications.
            </p>
            <Button onClick={() => setIsAddOpen(true)} className="bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700">
              <UserPlus className="h-4 w-4 mr-2" />
              Add First Recipient
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            {recipients.map((recipient: any) => (
              <div
                key={recipient.id}
                className="flex items-center justify-between p-4 bg-white rounded-xl border border-slate-200 hover:shadow-md transition-shadow"
              >
                <div className="flex items-center space-x-4">
                  <div className={`w-3 h-3 rounded-full ${recipient.isActive ? 'bg-green-500' : 'bg-gray-400'}`} />
                  <div>
                    <h4 className="font-medium text-gray-900">{recipient.name}</h4>
                    <p className="text-sm text-gray-600">{recipient.email}</p>
                  </div>
                </div>
                
                <div className="flex items-center space-x-3">
                  <div className="flex items-center space-x-2">
                    <span className="text-sm text-gray-600">Active</span>
                    <Switch
                      checked={recipient.isActive}
                      onCheckedChange={(checked) => 
                        toggleStatusMutation.mutate({ id: recipient.id, isActive: checked })
                      }
                      disabled={toggleStatusMutation.isPending}
                    />
                  </div>
                  
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => deleteRecipientMutation.mutate(recipient.id)}
                    disabled={deleteRecipientMutation.isPending}
                    className="text-red-600 hover:text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}