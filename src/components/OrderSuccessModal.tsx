import React, { useState, useEffect, useMemo } from 'react';
import { Check, Clock, Printer } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { calculateTax, resolvePrepSeconds } from '../data/commercePolicy';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

export const OrderSuccessModal: React.FC = () => {
  const { activeOrder, setActiveOrder, liveOrders } = useStore();

  const currentOrder = useMemo(() => {
    if (!activeOrder) return null;
    return liveOrders.find((o) => o.orderId === activeOrder.orderId) || activeOrder;
  }, [activeOrder, liveOrders]);

  const orderId = currentOrder?.orderId;
  const orderStatus = currentOrder?.status;
  const prepMinutes = currentOrder?.prepMinutes;
  const isFinished = orderStatus === 'ready' || orderStatus === 'completed';
  const initialSeconds = isFinished ? 0 : resolvePrepSeconds(prepMinutes);

  // Countdown state is tagged with the order it belongs to, so a status change
  // never resets it and a newly opened order never shows a stale 0 ("Ready!").
  const [countdown, setCountdown] = useState<{ orderId?: string; seconds: number }>({
    orderId,
    seconds: initialSeconds,
  });

  useEffect(() => {
    if (!orderId) return;
    if (isFinished) {
      setCountdown({ orderId, seconds: 0 });
      return;
    }
    setCountdown((prev) =>
      prev.orderId === orderId ? prev : { orderId, seconds: resolvePrepSeconds(prepMinutes) }
    );
  }, [orderId, isFinished, prepMinutes]);

  useEffect(() => {
    if (!orderId || isFinished) return;
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev.orderId !== orderId) {
          clearInterval(timer);
          return prev;
        }
        if (prev.seconds <= 1) {
          clearInterval(timer);
          return { orderId, seconds: 0 };
        }
        return { orderId, seconds: prev.seconds - 1 };
      });
    }, 1000);
    return () => {
      clearInterval(timer);
    };
  }, [orderId, isFinished]);

  const secondsRemaining = countdown.orderId === orderId ? countdown.seconds : initialSeconds;

  const prepStage = useMemo(() => {
    const status = currentOrder?.status;
    if (status === 'ready' || status === 'completed' || secondsRemaining <= 0) {
      return 3;
    }
    const totalSeconds = resolvePrepSeconds(currentOrder?.prepMinutes);
    if (status === 'brewing' || secondsRemaining <= totalSeconds * 0.5) {
      return 2;
    }
    return 1;
  }, [currentOrder?.status, currentOrder?.prepMinutes, secondsRemaining]);

  if (!currentOrder) return null;

  const minutes = Math.floor(secondsRemaining / 60);
  const seconds = secondsRemaining % 60;
  const formattedTime = `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;

  const subtotal = currentOrder.subtotal ?? (currentOrder.items || []).reduce((sum: number, item: any) => sum + (item.unitPrice || 0) * (item.quantity || 1), 0);
  const discount = currentOrder.discount ?? 0;
  const tax = currentOrder.tax ?? calculateTax(subtotal - discount);
  const tip = currentOrder.tipAmount ?? 0;
  const total = currentOrder.total ?? Number((Math.max(0, subtotal - discount) + tax + tip).toFixed(2));

  return (
    <Dialog open={Boolean(activeOrder)} onOpenChange={(open) => !open && setActiveOrder(null)}>
      <DialogContent className="max-w-md p-0 bg-paper dark:bg-dark-subtle border border-hairline dark:border-dark-hairline flex flex-col max-h-[90vh] overflow-hidden">
        {/* Header */}
        <DialogHeader className="p-5 sm:p-6 bg-surface dark:bg-dark-card border-b border-hairline dark:border-dark-hairline text-center items-center">
          <div className="w-12 h-12 bg-ink text-paper dark:bg-dark-text-main dark:text-dark-canvas flex items-center justify-center mx-auto mb-3 shadow-md">
            <Check className="w-6 h-6 stroke-[2.5]" aria-hidden="true" />
          </div>

          <DialogTitle className="font-serif font-bold text-xl sm:text-2xl text-ink dark:text-dark-text-main">
            Order #{currentOrder.orderId} Confirmed
          </DialogTitle>
          <p className="text-xs font-mono text-ink-muted dark:text-dark-text-muted mt-1">
            {prepStage === 3
              ? 'Your order is ready for pickup at the counter!'
              : "We're preparing your order for pickup at the counter."}
          </p>
        </DialogHeader>

        {/* Live Prep Status */}
        <div className="p-4 sm:p-6 space-y-4 sm:space-y-5 text-sm overflow-y-auto flex-1">
          
          {/* Estimated time — a ruled row, not a nested card */}
          <div className="py-3.5 sm:py-4 border-y border-hairline dark:border-dark-hairline flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-mono font-semibold text-ink-muted dark:text-dark-text-muted">
              <Clock className="w-4 h-4 text-vermillion dark:text-dark-vermillion" aria-hidden="true" />
              <span>Estimated Time:</span>
            </div>
            <span className="font-mono tabular-nums font-bold text-xl text-vermillion dark:text-dark-vermillion">
              {prepStage === 3 ? 'Ready!' : formattedTime}
            </span>
          </div>

          {/* 3 Step Indicator — selection by fill, no nested borders */}
          <div className="grid grid-cols-3 gap-2 text-xs text-center font-mono uppercase tracking-wider">
            <div className={`p-2.5 font-semibold ${prepStage >= 1 ? 'bg-ink dark:bg-dark-text-main text-paper dark:text-dark-canvas' : 'bg-surface dark:bg-dark-card text-ink-faint'}`}>
              Grinding
            </div>
            <div className={`p-2.5 font-semibold ${prepStage >= 2 ? 'bg-ink dark:bg-dark-text-main text-paper dark:text-dark-canvas' : 'bg-surface dark:bg-dark-card text-ink-faint'}`}>
              Brewing
            </div>
            <div className={`p-2.5 font-semibold ${prepStage >= 3 ? 'bg-ink dark:bg-dark-text-main text-paper dark:text-dark-canvas' : 'bg-surface dark:bg-dark-card text-ink-faint'}`}>
              Ready
            </div>
          </div>

          {/* Pickup details — a ruled block, not a nested card */}
          <div className="py-3.5 border-y border-hairline dark:border-dark-hairline text-xs font-mono space-y-1 text-ink-muted dark:text-dark-text-muted">
            <div className="flex justify-between">
              <span>Name on Order:</span>
              <strong className="text-ink dark:text-dark-text-main">{currentOrder.pickupName}</strong>
            </div>
            <div className="flex justify-between">
              <span>Pickup Spot:</span>
              <strong className="text-ink dark:text-dark-text-main">Front Counter</strong>
            </div>
          </div>

          {/* Item Breakdown */}
          <div className="space-y-2 border-t border-hairline dark:border-dark-hairline pt-3 max-h-32 overflow-y-auto">
            {(currentOrder.items || []).map((item: any, idx: number) => (
              <div key={idx} className="flex justify-between text-xs text-ink dark:text-dark-text-main font-mono">
                <span>{item.quantity}× {item.name}</span>
                <span className="font-semibold">${((item.unitPrice || 0) * (item.quantity || 1)).toFixed(2)}</span>
              </div>
            ))}
          </div>

          {/* Receipt Breakdown */}
          <div className="border-t border-hairline dark:border-dark-hairline pt-3 space-y-1.5 text-xs font-mono tabular-nums text-ink-muted dark:text-dark-text-muted">
            <div className="flex justify-between">
              <span>Subtotal:</span>
              <span className="text-ink dark:text-dark-text-main">${subtotal.toFixed(2)}</span>
            </div>
            <div className={`flex justify-between ${discount > 0 ? 'text-vermillion dark:text-dark-vermillion font-semibold' : ''}`}>
              <span>Loyalty Discount:</span>
              <span>{discount > 0 ? `-$${discount.toFixed(2)}` : '$0.00'}</span>
            </div>
            <div className="flex justify-between">
              <span>Sales Tax:</span>
              <span className="text-ink dark:text-dark-text-main">${tax.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span>Tip:</span>
              <span className="text-ink dark:text-dark-text-main">${tip.toFixed(2)}</span>
            </div>
            <div className="border-t border-hairline dark:border-dark-hairline pt-2 flex justify-between text-sm font-bold text-ink dark:text-dark-text-main font-sans">
              <span>Total Paid:</span>
              <span className="text-vermillion dark:text-dark-vermillion font-mono">${total.toFixed(2)}</span>
            </div>
          </div>

          {/* Actions */}
          <div className="flex gap-2.5 pt-1">
            <Button
              onClick={() => window.print()}
              variant="outline"
              size="default"
              className="flex-1"
            >
              <Printer className="w-3.5 h-3.5 mr-1" />
              <span>Print</span>
            </Button>
            <Button
              onClick={() => setActiveOrder(null)}
              variant="editorial"
              size="default"
              className="flex-1"
            >
              Done
            </Button>
          </div>

        </div>
      </DialogContent>
    </Dialog>
  );
};
