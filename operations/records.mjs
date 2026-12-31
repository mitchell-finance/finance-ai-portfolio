// Fictional documents at 28 June. GBP becomes integer pence on import.
export const invoices=[
  // Company, customer, invoice, GBP, days overdue, collections flag, message
  ['North','A01','1068',210000,16,'Open','Please send our statement and an invoice copy.'],
  ['North','A02','1069',135000,12,'Promise','We will settle by Friday.'],
  ['Midlands','A01','1068',120000,20,'Open','Can we have a copy of the outstanding invoice?'],
  ['Midlands','A04','1071',85000,8,'Promise','The balance will be paid next week.'],
  ['East','A05','1072',160000,33,'Dispute','We dispute the delivery charge.'],
  ['East','A06','1073',95000,0,'Open','Please send a statement.'],
  ['South','A07','1074',115000,17,'Open','We reject this charge and need a credit.'],
  ['South','A08','1075',45000,7,'Open','Please send the missing invoice copy.'],
  ['Wales','A09','1076',75000,41,'Open','Please send another statement.'],
  ['Wales','A10','1077',65000,9,'Open','We will pay the balance next week.'],
  ['West','A11','1078',60000,14,'Open','Could we have the invoice copy?'],
  ['West','A12','1079',35000,11,'Open','Ring us about June.'],
].map(([company,customer,invoice,gbp,days,flag,message])=>({
  company,customer,invoice,issued:gbp*100,days,flag,message
}))
export const receipts=[
  {ref:'B10',company:'North',customer:'A01',invoice:'1068',amount:21000000},
  {ref:'B11',company:'Midlands',customer:'A04',invoice:'1071',amount:2500000}
]
export const late={ref:'B12',company:'West',customer:'A11',invoice:'1078',amount:6000000}
export const samples={
  Documents:['send statement please','copy of invoice','send another statement','missing invoice copy','send outstanding invoice copy','email statement copy'],
  Promise:['we will pay on Friday','settle next week','balance paid tomorrow','will settle by Monday','we will pay next week','balance will be paid'],
  Dispute:['we dispute delivery','reject this charge','we need credit','amount wrong','dispute charges','reject charge credit']
}
