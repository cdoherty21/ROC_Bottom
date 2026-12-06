#include "ROCGameplayDirector.h"
#include "Camera/CameraComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/SkeletalMeshComponent.h"
#include "Engine/DirectionalLight.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "GameFramework/Character.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/PlayerController.h"
#include "GameFramework/SpringArmComponent.h"
#include "InputCoreTypes.h"
#include "WheeledVehiclePawn.h"
#include "ChaosVehicleMovementComponent.h"

AROCGameplayDirector::AROCGameplayDirector()
{
    PrimaryActorTick.bCanEverTick = true;
}
void AROCGameplayDirector::RestoreCamera()
{
    if (USpringArmComponent* A = Arm.Get())
    {
        A->TargetArmLength = OriginalLength;
        A->TargetOffset = OriginalTarget;
        A->SocketOffset = OriginalSocket;
        A->bDoCollisionTest = bOriginalCollision;
    }
    if (ACharacter* C = Walker.Get())
        if (C->GetMesh()) C->GetMesh()->SetOwnerNoSee(bOriginalOwnerNoSee);
    Arm.Reset();
    bFirstPerson = false;
}
void AROCGameplayDirector::ToggleCamera(ACharacter* C)
{
    if (bFirstPerson) { RestoreCamera(); return; }
    auto* A = C->FindComponentByClass<USpringArmComponent>();
    if (!A || !C->FindComponentByClass<UCameraComponent>() || !C->GetMesh()) return;
    Walker = C;
    Arm = A;
    OriginalLength = A->TargetArmLength;
    OriginalTarget = A->TargetOffset;
    OriginalSocket = A->SocketOffset;
    bOriginalCollision = A->bDoCollisionTest;
    bOriginalOwnerNoSee = C->GetMesh()->bOwnerNoSee;
    A->TargetArmLength = 0.f;
    A->TargetOffset = FVector(0,0,C->BaseEyeHeight);
    A->SocketOffset = FVector::ZeroVector;
    A->bDoCollisionTest = false;
    C->GetMesh()->SetOwnerNoSee(true);
    bFirstPerson = true;
}
void AROCGameplayDirector::EnterCar(APlayerController* PC, ACharacter* C)
{
    AWheeledVehiclePawn* Best = nullptr;
    float Distance = FMath::Square(350.f);
    for (TActorIterator<AWheeledVehiclePawn> It(GetWorld()); It; ++It)
    {
        auto* Car = *It;
        if (!Car->ActorHasTag(FName("ROCDriveable")) || Car->GetController() || !Car->GetVehicleMovementComponent()) continue;
        const float D = FVector::DistSquared(C->GetActorLocation(), Car->GetActorLocation());
        if (D < Distance) { Best = Car; Distance = D; }
    }
    if (!Best) return;
    RestoreCamera();
    Walker = C;
    PC->Possess(Best);
    if (PC->GetPawn() != Best) return;
    C->GetCharacterMovement()->DisableMovement();
    C->SetActorEnableCollision(false);
    C->SetActorHiddenInGame(true);
    Vehicle = Best;
}
void AROCGameplayDirector::LeaveCar(APlayerController* PC)
{
    auto* Car = Vehicle.Get();
    auto* C = Walker.Get();
    if (!Car || !C || Car->GetVelocity().Size() > 100.f) return;
    auto* Cap = C->GetCapsuleComponent();
    const float Half = Cap->GetScaledCapsuleHalfHeight();
    const float Radius = Cap->GetScaledCapsuleRadius();
    FCollisionQueryParams Query(SCENE_QUERY_STAT(ROCExit),false,C);
    Query.AddIgnoredActor(Car);
    for (float Side : {-1.f,1.f})
    {
        const FVector Base = Car->GetActorLocation() + Car->GetActorRightVector()*Side*250.f;
        FHitResult Floor;
        if (!GetWorld()->LineTraceSingleByChannel(Floor,Base+FVector(0,0,150),Base-FVector(0,0,400),ECC_Visibility,Query)) continue;
        const FVector Exit = Floor.ImpactPoint+FVector(0,0,Half+5.f);
        // Check the actual capsule including the car; do not teleport through a wall.
        FCollisionQueryParams Overlap(SCENE_QUERY_STAT(ROCExitCapsule),false,C);
        if (GetWorld()->OverlapBlockingTestByChannel(Exit,FQuat::Identity,ECC_Pawn,FCollisionShape::MakeCapsule(Radius,Half),Overlap)) continue;
        if (auto* Move = Car->GetVehicleMovementComponent())
        {
            Move->SetThrottleInput(0); Move->SetSteeringInput(0); Move->SetBrakeInput(1); Move->SetHandbrakeInput(true);
        }
        C->SetActorLocation(Exit,false,nullptr,ETeleportType::TeleportPhysics);
        PC->Possess(C);
        if (PC->GetPawn() != C) return;
        C->SetActorHiddenInGame(false);
        C->SetActorEnableCollision(true);
        C->GetCharacterMovement()->SetMovementMode(MOVE_Walking);
        Vehicle.Reset();
        return;
    }
}
void AROCGameplayDirector::Tick(float Dt)
{
    Super::Tick(Dt);
    if (bAdvanceTime && IsValid(Sun))
        Sun->AddActorLocalRotation(FRotator(360.f*Dt/FMath::Max(60.f,DayLengthSeconds),0,0));
    auto* PC = GetWorld()->GetFirstPlayerController();
    if (!PC || !PC->IsLocalController() || !PC->GetPawn()) return;
    auto* C = Cast<ACharacter>(PC->GetPawn());
    if (bFirstPerson && C != Walker.Get()) RestoreCamera();
    const bool Camera = PC->WasInputKeyJustPressed(EKeys::F5) || PC->WasInputKeyJustPressed(EKeys::Gamepad_RightThumbstick);
    const bool Interact = PC->WasInputKeyJustPressed(EKeys::E) || PC->WasInputKeyJustPressed(EKeys::Gamepad_FaceButton_Left);
    if (C)
    {
        if (Camera) ToggleCamera(C);
        if (Interact) EnterCar(PC,C);
        return;
    }
    auto* Car = Vehicle.Get();
    if (!Car || PC->GetPawn() != Car) return;
    if (Interact) { LeaveCar(PC); if (PC->GetPawn() != Car) return; }
    auto* Move = Car->GetVehicleMovementComponent();
    if (!Move) return;
    const float Throttle = FMath::Max(PC->IsInputKeyDown(EKeys::W)?1.f:0.f,PC->GetInputAnalogKeyState(EKeys::Gamepad_RightTriggerAxis));
    const float Brake = FMath::Max(PC->IsInputKeyDown(EKeys::S)?1.f:0.f,PC->GetInputAnalogKeyState(EKeys::Gamepad_LeftTriggerAxis));
    const float Steer = (PC->IsInputKeyDown(EKeys::D)?1.f:0.f)-(PC->IsInputKeyDown(EKeys::A)?1.f:0.f)+PC->GetInputAnalogKeyState(EKeys::Gamepad_LeftX);
    Move->SetThrottleInput(FMath::Clamp(Throttle,0.f,1.f));
    Move->SetBrakeInput(FMath::Clamp(Brake,0.f,1.f));
    Move->SetSteeringInput(FMath::Clamp(Steer,-1.f,1.f));
    Move->SetHandbrakeInput(PC->IsInputKeyDown(EKeys::SpaceBar) || PC->IsInputKeyDown(EKeys::Gamepad_FaceButton_Bottom));
}
void AROCGameplayDirector::EndPlay(const EEndPlayReason::Type Reason)
{
    RestoreCamera();
    Super::EndPlay(Reason);
}
