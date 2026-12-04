/**
 * Brandkin UI primitives.
 *
 * shadcn/ui is a temporary implementation. Product screens import from this
 * module, not from `components/ui`, so a later design system can replace the
 * wrappers in one place. Colour, radius, and type live in `app/globals.css`.
 */
export { Button, buttonVariants } from "@/components/ui/button";
export { Input } from "@/components/ui/input";
export { Textarea } from "@/components/ui/textarea";
export { Badge } from "@/components/ui/badge";
export { Card } from "@/components/ui/card";
export { Label } from "@/components/ui/label";
export { Checkbox } from "@/components/ui/checkbox";
export { Separator } from "@/components/ui/separator";
export { ScrollArea } from "@/components/ui/scroll-area";
export { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
export {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
export {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
export {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
export { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
export { cn } from "@/lib/utils";
export { Skeleton } from "@/components/skeleton";
