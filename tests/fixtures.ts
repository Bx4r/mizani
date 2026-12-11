import {emptyData,type Profile} from '../src/domain.ts';
export const profile:Profile={name:'اختبار',sex:'male',dob:'1990-01-01',height:180,startWeight:100,goal:80,activity:1.2,rate:.5,manualTdee:null,manualTarget:null,protein:100,water:2000,steps:6000,weeklyDays:5,zone:'Asia/Riyadh',theme:'light',dateFormat:'ar-SA',reminders:true};
export const fixture=()=>({...emptyData(),profile:structuredClone(profile)});
