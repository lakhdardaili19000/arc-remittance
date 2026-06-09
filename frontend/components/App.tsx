"use client";
import { useEffect, useState } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { parseEther, formatEther, keccak256, toBytes } from "viem";
import { ConnectButton } from "./ConnectButton";

const ADDR = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || "0x0") as `0x${string}`;
const ABI = [
  { name: "send", type: "function", stateMutability: "payable", inputs: [{ name: "recipient", type: "address" }, { name: "codeHash", type: "bytes32" }, { name: "memo", type: "string" }, { name: "expiryDays", type: "uint256" }], outputs: [] },
  { name: "claim", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }, { name: "code", type: "string" }], outputs: [] },
  { name: "refund", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "getTransfer", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ type: "tuple", components: [{ name: "sender", type: "address" }, { name: "recipient", type: "address" }, { name: "amount", type: "uint256" }, { name: "codeHash", type: "bytes32" }, { name: "memo", type: "string" }, { name: "claimed", type: "bool" }, { name: "refunded", type: "bool" }, { name: "expiry", type: "uint256" }, { name: "createdAt", type: "uint256" }] }] },
  { name: "totalTransfers", type: "function", stateMutability: "view", inputs: [], outputs: [{ type: "uint256" }] },
] as const;
const fmt = (a: string) => `${a.slice(0,6)}...${a.slice(-4)}`;

export default function App() {
  const { address, isConnected } = useAccount();
  const [tab, setTab] = useState<"claim"|"send">("send");
  const [viewId, setViewId] = useState("0");
  const [claimCode, setClaimCode] = useState("");
  const [form, setForm] = useState({ recipient: "", amount: "50", code: "", memo: "", days: "30" });
  const { data: total, refetch: rTotal } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalTransfers" });
  const { data: t, refetch: rT } = useReadContract({ address: ADDR, abi: ABI, functionName: "getTransfer", args: [BigInt(viewId||"0")] });
  const { writeContract, data: txHash, isPending, reset } = useWriteContract();
  const { isSuccess, isLoading: isConfirming } = useWaitForTransactionReceipt({ hash: txHash, query: { enabled: !!txHash } });
  useEffect(() => { if(!isSuccess) return; rTotal(); rT(); reset(); setForm({recipient:"",amount:"50",code:"",memo:"",days:"30"}); setClaimCode(""); }, [isSuccess]); // eslint-disable-line
  const busy = isPending || isConfirming;
  const isSender = address?.toLowerCase() === t?.sender.toLowerCase();

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white flex flex-col">
      <header className="border-b border-gray-800 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3"><span className="text-2xl">✈️</span><span className="font-bold text-lg">Arc Remittance</span><span className="text-xs bg-sky-500/20 text-sky-400 border border-sky-500/30 px-2 py-0.5 rounded-full">{total?.toString() ?? "0"} transfers</span></div>
        <ConnectButton />
      </header>
      <main className="flex-1 max-w-xl mx-auto w-full px-4 py-8 space-y-6">
        <div className="text-center"><h1 className="text-4xl font-extrabold bg-gradient-to-br from-sky-400 to-blue-500 bg-clip-text text-transparent">Remittance ✈️</h1><p className="text-gray-400 text-sm mt-1">Send money home — claim with a secret code</p></div>
        {busy && <div className="text-center text-sm text-sky-400 bg-sky-500/10 border border-sky-500/20 rounded-xl py-3 animate-pulse">{isPending ? "Confirm in wallet..." : "Processing..."}</div>}
        <div className="flex gap-2">{(["send","claim"] as const).map(t => <button key={t} onClick={() => setTab(t)} className={`flex-1 py-2 rounded-xl text-sm font-semibold capitalize transition-all ${tab===t?"bg-sky-500 text-white":"bg-gray-800 text-gray-400 hover:bg-gray-700"}`}>{t}</button>)}</div>
        {tab === "send" && <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
          <div className="space-y-1"><label className="text-xs text-gray-500 uppercase tracking-wider">Recipient (optional, anyone if blank)</label><input value={form.recipient} onChange={e=>setForm(f=>({...f,recipient:e.target.value}))} placeholder="0x..." className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm font-mono focus:outline-none focus:border-sky-500" /></div>
          <div className="grid grid-cols-2 gap-3"><div className="space-y-1"><label className="text-xs text-gray-500 uppercase tracking-wider">Amount (USDC)</label><input value={form.amount} onChange={e=>setForm(f=>({...f,amount:e.target.value}))} type="number" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-sky-500" /></div><div className="space-y-1"><label className="text-xs text-gray-500 uppercase tracking-wider">Expiry (days)</label><input value={form.days} onChange={e=>setForm(f=>({...f,days:e.target.value}))} type="number" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-sky-500" /></div></div>
          <div className="space-y-1"><label className="text-xs text-gray-500 uppercase tracking-wider">Secret Code (give to recipient)</label><input value={form.code} onChange={e=>setForm(f=>({...f,code:e.target.value}))} className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-sky-500" /></div>
          <div className="space-y-1"><label className="text-xs text-gray-500 uppercase tracking-wider">Memo</label><input value={form.memo} onChange={e=>setForm(f=>({...f,memo:e.target.value}))} placeholder="For mom" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-sky-500" /></div>
          <button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"send",args:[(form.recipient||"0x0000000000000000000000000000000000000000") as `0x${string}`,keccak256(toBytes(form.code)),form.memo,BigInt(form.days||"1")],value:parseEther(form.amount||"0")})} disabled={!isConnected||busy||!form.code} className="w-full py-3 font-bold rounded-xl bg-gradient-to-r from-sky-500 to-blue-500 text-white hover:opacity-90 disabled:opacity-40">{busy?"...":"Send ✈️"}</button>
        </div>}
        {tab === "claim" && <div className="space-y-4">
          <input value={viewId} onChange={e=>setViewId(e.target.value)} placeholder="Transfer ID" type="number" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-sky-500" />
          {t && <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 space-y-4">
            <div className="flex justify-between items-start"><div><h3 className="font-bold text-2xl">{formatEther(t.amount)} USDC</h3><p className="text-xs text-gray-500">from {fmt(t.sender)}</p></div><span className={`text-xs px-2 py-1 rounded-full font-semibold ${t.claimed?"bg-green-500/20 text-green-400":t.refunded?"bg-gray-700 text-gray-400":"bg-sky-500/20 text-sky-400"}`}>{t.claimed?"Claimed":t.refunded?"Refunded":"Pending"}</span></div>
            {t.memo && <p className="text-sm text-gray-400">"{t.memo}"</p>}
            {!t.claimed && !t.refunded && <div className="space-y-2"><input value={claimCode} onChange={e=>setClaimCode(e.target.value)} placeholder="Enter secret code" className="w-full bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-sky-500" /><button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"claim",args:[BigInt(viewId),claimCode]})} disabled={!isConnected||busy||!claimCode} className="w-full py-3 bg-sky-500 text-white font-bold rounded-xl hover:bg-sky-400 disabled:opacity-40">{busy?"...":"Claim ✈️"}</button></div>}
            {!t.claimed && !t.refunded && isSender && <button onClick={()=>writeContract({address:ADDR,abi:ABI,functionName:"refund",args:[BigInt(viewId)]})} disabled={busy} className="w-full py-2 bg-gray-700 text-gray-300 font-semibold rounded-xl hover:bg-gray-600 disabled:opacity-40 text-sm">{busy?"...":"Refund (after expiry)"}</button>}
          </div>}
        </div>}
      </main>
      <footer className="border-t border-gray-800 py-4 text-center text-gray-600 text-xs">Built on <a href="https://arc.network" target="_blank" rel="noopener noreferrer" className="text-sky-400 hover:underline">Arc Network</a></footer>
    </div>
  );
}
