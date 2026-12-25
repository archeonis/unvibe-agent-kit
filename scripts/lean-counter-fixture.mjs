export const recipe = {base:"omega",preservation:"omega",initial:"0",step:["0","1"]};
export const specification = `module Induction
  type State = Int end type
  type Init(s:State) = s=0 end type
  type Advance(s:State,t:State) = t=s+1 end type
  type Nonnegative(s:State) = s>=0 end type
  type Scope:point product kind:String end product = record kind:"unbounded" end record end type
  type Command = sum Increment:Int end sum end type
  type InitialPoint:point Int = 0 end type
  type Step(s:State,cmd:Command):point product next:Int,output:Int end product =
    record next:s+1,output:s+1 end record
  end type
  type Gluing(s:State,t:State) = s=t end type
  type RuntimeCarrier:point product abstractStates:Set(Int),concreteStates:Set(Int),commands:Set(Command) end product =
    record abstractStates:set[0,1,2],concreteStates:set[0,1,2],commands:set[Variant("Increment",1)] end record
  end type
  type RuntimeScope:point product kind:String,runs:Int,maxSteps:Int end product =
    record kind:"traces",runs:4,maxSteps:2 end record
  end type
  refinement CounterRuntime abstract initial Induction.InitialPoint step Induction.Step end abstract
    concrete "../counter.mjs" gluing Induction.Gluing carrier Induction.RuntimeCarrier scope Induction.RuntimeScope
  end refinement
  refinement CounterSafe abstract safety Induction.State end abstract scope Induction.Scope invariant Induction.Nonnegative
    initial Induction.Init next Induction.Advance
  end refinement
end module`;
