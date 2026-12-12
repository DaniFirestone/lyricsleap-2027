
"use client";

import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription, DialogClose } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Pencil } from 'lucide-react';

interface EditDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentTitle: string;
  currentArtist?: string;
  onSave: (newTitle: string, newArtist?: string) => void;
}

export function EditDetailsModal({
  isOpen,
  onClose,
  currentTitle,
  currentArtist: currentArtistProp,
  onSave,
}: EditDetailsModalProps) {
  const [title, setTitle] = useState(currentTitle);
  const [artist, setArtist] = useState(currentArtistProp || "");

  useEffect(() => {
    if (isOpen) {
      setTitle(currentTitle);
      setArtist(currentArtistProp || "");
    }
  }, [isOpen, currentTitle, currentArtistProp]);

  const handleSave = () => {
    onSave(title, artist.trim() ? artist : undefined);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-headline text-2xl">
            <Pencil className="h-6 w-6 text-primary" />
            Edit Content Details
          </DialogTitle>
          <DialogDescription>
            Update the title and artist for your content.
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-4 py-4">
          <div className="space-y-1">
            <Label htmlFor="edit-title">Title</Label>
            <Input 
              id="edit-title" 
              value={title} 
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enter title" 
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="edit-artist">Artist (Optional)</Label>
            <Input 
              id="edit-artist" 
              value={artist} 
              onChange={(e) => setArtist(e.target.value)}
              placeholder="Enter artist name"
            />
          </div>
        </div>
        
        <DialogFooter className="gap-2 sm:gap-0">
          <DialogClose asChild>
            <Button type="button" variant="outline">
              Cancel
            </Button>
          </DialogClose>
          <Button type="button" onClick={handleSave} className="bg-primary hover:bg-primary/90 text-primary-foreground">
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

    
