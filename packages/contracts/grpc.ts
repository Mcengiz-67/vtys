import grpc from '@grpc/grpc-js'
import { loadSync } from '@grpc/proto-loader'
import { fileURLToPath } from 'node:url'

const definition=loadSync(fileURLToPath(new URL('./recommendation.proto',import.meta.url)),{
 keepCase:false, longs:Number,enums:String,defaults:false,arrays:true,oneofs:true,
})
const proto=grpc.loadPackageDefinition(definition)
export const RecommendationService=(proto.sanauygun as any).v1.RecommendationPlanningService as grpc.ServiceClientConstructor
