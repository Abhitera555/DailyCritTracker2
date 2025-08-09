import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Mail, Send, CheckCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface SendMeetingSummaryProps {
  meetingDate: string;
}

export default function SendMeetingSummary({ meetingDate }: SendMeetingSummaryProps) {
  const [isOpen, setIsOpen] = useState(false);
  const { toast } = useToast();

  // Fetch active email recipients
  const { data: recipients, isLoading: recipientsLoading } = useQuery({
    queryKey: ['/api/email-recipients'],
    enabled: isOpen,
  });

  // Fetch critical items for the meeting date
  const { data: criticalItems, isLoading: itemsLoading } = useQuery({
    queryKey: ['/api/critical-items', `date=${meetingDate}`],
    queryFn: () => fetch(`/api/critical-items?date=${meetingDate}`).then(res => res.json()),
    enabled: isOpen,
  });

  const sendEmailMutation = useMutation({
    mutationFn: async () => {
      return await apiRequest('/api/send-meeting-summary', 'POST', {
        meetingDate,
      });
    },
    onSuccess: () => {
      toast({
        title: "Email Sent Successfully",
        description: "Meeting summary has been sent to all active recipients.",
      });
      setIsOpen(false);
      queryClient.invalidateQueries({ queryKey: ['/api/email-logs'] });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to Send Email",
        description: error.message || "There was an error sending the meeting summary.",
        variant: "destructive",
      });
    },
  });

  const activeRecipients = recipients?.filter((r: any) => r.isActive) || [];
  const totalItems = criticalItems?.length || 0;
  const completedItems = criticalItems?.filter((item: any) => item.status === 'completed').length || 0;
  const pendingItems = criticalItems?.filter((item: any) => item.status === 'pending').length || 0;
  const highPriorityItems = criticalItems?.filter((item: any) => ['high', 'critical'].includes(item.criticalityLevel)).length || 0;

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button className="bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white">
          <Send className="h-4 w-4 mr-2" />
          Send Meeting Summary
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Mail className="h-5 w-5 text-blue-600" />
            Send Meeting Summary
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Meeting Date */}
          <div>
            <label className="text-sm font-medium text-gray-700">Meeting Date</label>
            <p className="text-lg font-semibold text-gray-900">
              {new Date(meetingDate).toLocaleDateString('en-US', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric'
              })}
            </p>
          </div>

          {/* Summary Stats */}
          <div className="bg-gray-50 rounded-lg p-4">
            <h4 className="font-medium text-gray-900 mb-3">Summary Statistics</h4>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <span className="text-gray-600">Total Items:</span>
                <span className="font-semibold ml-2">{totalItems}</span>
              </div>
              <div>
                <span className="text-gray-600">Completed:</span>
                <span className="font-semibold ml-2 text-green-600">{completedItems}</span>
              </div>
              <div>
                <span className="text-gray-600">Pending:</span>
                <span className="font-semibold ml-2 text-orange-600">{pendingItems}</span>
              </div>
              <div>
                <span className="text-gray-600">High Priority:</span>
                <span className="font-semibold ml-2 text-red-600">{highPriorityItems}</span>
              </div>
            </div>
          </div>

          {/* Recipients */}
          <div>
            <label className="text-sm font-medium text-gray-700 mb-2 block">
              Email Recipients ({activeRecipients.length})
            </label>
            {recipientsLoading ? (
              <div className="text-sm text-gray-500">Loading recipients...</div>
            ) : activeRecipients.length === 0 ? (
              <div className="text-sm text-orange-600 bg-orange-50 rounded-lg p-3">
                <p>No active email recipients configured.</p>
                <p>Please add recipients in the Masters section first.</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-32 overflow-y-auto">
                {activeRecipients.map((recipient: any) => (
                  <div key={recipient.id} className="flex items-center gap-2">
                    <CheckCircle className="h-4 w-4 text-green-500" />
                    <span className="text-sm text-gray-700">{recipient.name}</span>
                    <Badge variant="outline" className="text-xs">
                      {recipient.email}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Send Button */}
          <div className="pt-4">
            <Button
              onClick={() => sendEmailMutation.mutate()}
              disabled={sendEmailMutation.isPending || activeRecipients.length === 0}
              className="w-full bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700"
            >
              {sendEmailMutation.isPending ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Sending...
                </>
              ) : (
                <>
                  <Send className="h-4 w-4 mr-2" />
                  Send Email Summary
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}