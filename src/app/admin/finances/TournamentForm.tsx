'use client';
import {useState} from 'react';
import {saveEntry} from './actions';
import {euros} from '@/lib/finance';
export default function TournamentForm({anchor}:{anchor:string}){
 const [name,setName]=useState('P100'),[date,setDate]=useState(anchor),[time,setTime]=useState(''),[minutes,setMinutes]=useState(0),[pairs,setPairs]=useState(0),[price,setPrice]=useState(50),[rate,setRate]=useState(25),[fee,setFee]=useState(20),[status,setStatus]=useState('potentiel');
 const commission=Math.round(pairs*price*rate)/100;
 return <form action={saveEntry} className="form finance-form">
 <input type="hidden" name="anchor" value={date}/><input type="hidden" name="category" value="tournoi"/><input type="hidden" name="source" value="manual"/><input type="hidden" name="id" value=""/><input type="hidden" name="label" value={name+(time?' · '+time:'')+' · '+pairs+' paire(s)'}/><input type="hidden" name="revenue" value={commission.toFixed(2)}/><input type="hidden" name="note" value={'Inscriptions : '+pairs+' paires × '+price+' € ; commission '+rate+' %. Frais saisis pour cette opération.'}/>
 <label>Tournoi<input required maxLength={100} value={name} onChange={e=>setName(e.target.value)}/></label>
 <label>Date<input type="date" name="activity_date" required value={date} onChange={e=>setDate(e.target.value)}/></label>
 <label>Heure de début (si connue)<input type="time" value={time} onChange={e=>setTime(e.target.value)}/></label>
 <label>Durée en minutes<input type="number" name="minutes" min="0" max="1440" step="1" value={minutes} onChange={e=>setMinutes(Number(e.target.value))} required={!!time}/></label>
 <label>Paires inscrites (réelles ou réservées)<input type="number" min="0" max="500" step="1" value={pairs} onChange={e=>setPairs(Number(e.target.value))} required/></label>
 <label>Inscription par paire (€)<input type="number" min="0" max="1000" step=".01" value={price} onChange={e=>setPrice(Number(e.target.value))} required/></label>
 <label>Commission (%)<input type="number" min="0" max="100" step=".01" value={rate} onChange={e=>setRate(Number(e.target.value))} required/></label>
 <label>Frais à ta charge (€)<input name="fee" type="number" min="0" max="99999" step=".01" value={fee} onChange={e=>setFee(Number(e.target.value))} required/></label>
 <label>Statut<select name="status" value={status} onChange={e=>setStatus(e.target.value)}><option value="potentiel">Planifié / inscriptions réservées</option><option value="acquis">Réalisé · commission acquise</option><option value="annule">Annulé</option></select></label>
 <label>Frais réglés<select name="fee_paid"><option value="unknown">Non renseigné</option><option value="yes">Oui</option><option value="no">Non</option></select></label>
 <div className="full panel"><small>Ta commission (CA, avant frais et URSSAF)</small><h2>{euros(commission*100)}</h2><p className="muted">Les frais d'homologation de 20 € sont à saisir une seule fois par journée, ajustables. Aucun nombre de paires fictif.</p></div>
 <button className="btn full">Enregistrer le tournoi</button>
 </form>
}
