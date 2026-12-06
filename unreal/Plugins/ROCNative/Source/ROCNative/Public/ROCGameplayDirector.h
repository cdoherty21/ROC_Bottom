#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "ROCGameplayDirector.generated.h"

class ACharacter;
class APlayerController;
class AWheeledVehiclePawn;
class ADirectionalLight;
class USpringArmComponent;

UCLASS()
class ROCNATIVE_API AROCGameplayDirector : public AActor
{
    GENERATED_BODY()
public:
    AROCGameplayDirector();
    virtual void Tick(float DeltaSeconds) override;
    virtual void EndPlay(const EEndPlayReason::Type Reason) override;

    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="ROC")
    TObjectPtr<ADirectionalLight> Sun;
    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="ROC")
    bool bAdvanceTime = false;
    UPROPERTY(EditAnywhere, BlueprintReadWrite, Category="ROC", meta=(ClampMin="60"))
    float DayLengthSeconds = 1800.f;

private:
    TWeakObjectPtr<ACharacter> Walker;
    TWeakObjectPtr<AWheeledVehiclePawn> Vehicle;
    TWeakObjectPtr<USpringArmComponent> Arm;
    float OriginalLength = 0.f;
    FVector OriginalTarget = FVector::ZeroVector;
    FVector OriginalSocket = FVector::ZeroVector;
    bool bOriginalCollision = true;
    bool bOriginalOwnerNoSee = false;
    bool bFirstPerson = false;
    void ToggleCamera(ACharacter* Character);
    void RestoreCamera();
    void EnterCar(APlayerController* PC, ACharacter* Character);
    void LeaveCar(APlayerController* PC);
};
